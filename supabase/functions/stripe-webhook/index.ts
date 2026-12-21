import { settleVerifiedInstallment } from "../_shared/installment-settlement.ts";
import { fulfillVerifiedGuestCheckout } from "../_shared/guest-checkout-fulfillment.ts";
import { stripePaymentState } from "../_shared/payment-routing.ts";
// Stripe webhook receiver - ensures enrollment is fulfilled even if user closes window before redirect
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCorsHeaders, handleCors } from "../_shared/cors.ts";
import { getStripeSecretKey, retrieveStripeCheckoutSession } from "../_shared/stripe.ts";
import { stripeSessionMatchesOrders } from "../_shared/stripe-order-validation.ts";

Deno.serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  const corsHeaders = getCorsHeaders(req);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const stripeKey = await getStripeSecretKey(supabase);
    if (!stripeKey) {
      return new Response(JSON.stringify({ error: "Stripe not configured" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = await req.json();
    const eventType = payload?.type;

    if (["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed"].includes(eventType)) {
      const sessionObj = payload?.data?.object;
      const sessionId = sessionObj?.id;

      if (sessionId) {
        // Re-verify directly with Stripe API to ensure event payload authenticity
        const verifiedSession = await retrieveStripeCheckoutSession(sessionId, stripeKey);
        const isPaid = stripePaymentState(verifiedSession) === "paid";

        if (stripePaymentState(verifiedSession) === "failed") {
          const { error: updateError } = await supabase.from("orders").update({ status: "failed" })
            .eq("stripe_session_id", sessionId).eq("status", "pending");
          if (updateError) throw updateError;
        }

        if (isPaid && verifiedSession.metadata?.installment_payment_id) {
          await settleVerifiedInstallment(supabase, verifiedSession.metadata.installment_payment_id, { gateway: "stripe", amount: Number(verifiedSession.amount_total), currency: String(verifiedSession.currency), reference: verifiedSession.client_reference_id || "", userId: verifiedSession.metadata.user_id, providerId: verifiedSession.id });
          return new Response(JSON.stringify({ received: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (verifiedSession.metadata?.guest_checkout_id) {
          const { data: sessionRow } = await supabase
            .from("guest_checkout_sessions")
            .select("*")
            .eq("id", verifiedSession.metadata.guest_checkout_id)
            .maybeSingle();
          if (sessionRow) {
            if (isPaid) {
              await fulfillVerifiedGuestCheckout(supabase, sessionRow, {
                gateway: "stripe",
                amountMinor: Number(verifiedSession.amount_total),
                currency: String(verifiedSession.currency).toUpperCase(),
                reference: verifiedSession.client_reference_id || sessionRow.reference,
                providerId: verifiedSession.id,
              });
            } else if (stripePaymentState(verifiedSession) === "failed") {
              await supabase.from("guest_checkout_sessions").update({ status: "failed", updated_at: new Date().toISOString() })
                .eq("id", sessionRow.id).eq("status", "pending");
            }
          }
          return new Response(JSON.stringify({ received: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
        if (isPaid) {
          const clientRef = verifiedSession.client_reference_id;
          const isCart = verifiedSession.metadata?.cart === "true" || clientRef?.startsWith("SE-CART-");

          if (isCart) {
            const { data: orders } = await supabase
              .from("orders")
              .select("*")
              .or(`stripe_session_id.eq.${sessionId},reference.like.${clientRef}--%`);

            if (orders && orders.length > 0) {
              if (!stripeSessionMatchesOrders(verifiedSession, orders)) {
                console.error("[Stripe Webhook] Cart session/order mismatch, fulfillment skipped", { sessionId, clientRef });
                return new Response(JSON.stringify({ received: true }), {
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                });
              }
              const courseIds: string[] = [];
              for (const o of orders) {
                if (o.status !== "completed") {
                  await supabase.from("orders").update({
                    status: "completed",
                    payment_gateway: "stripe",
                    stripe_session_id: sessionId,
                  }).eq("id", o.id);
                }
                await supabase.from("enrollments").upsert(
                  { user_id: o.user_id, course_id: o.course_id, payment_status: "paid" },
                  { onConflict: "user_id,course_id" }
                );
                courseIds.push(o.course_id);
              }
              await supabase.from("cart_items").delete().eq("user_id", orders[0].user_id).in("course_id", courseIds);
            }
          } else {
            const { data: order } = await supabase
              .from("orders")
              .select("*")
              .or(`stripe_session_id.eq.${sessionId},reference.eq.${clientRef}`)
              .maybeSingle();

            if (order) {
              if (!stripeSessionMatchesOrders(verifiedSession, [order])) {
                console.error("[Stripe Webhook] Session/order mismatch, fulfillment skipped", { sessionId, clientRef });
                return new Response(JSON.stringify({ received: true }), {
                  headers: { ...corsHeaders, "Content-Type": "application/json" },
                });
              }
              if (order.status !== "completed") {
                await supabase.from("orders").update({
                  status: "completed",
                  payment_gateway: "stripe",
                  stripe_session_id: sessionId,
                }).eq("id", order.id);
              }
              await supabase.from("enrollments").upsert(
                { user_id: order.user_id, course_id: order.course_id, payment_status: "paid" },
                { onConflict: "user_id,course_id" }
              );
            }
          }
        }
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[Stripe Webhook Error]:", err);
    return new Response(JSON.stringify({ error: "Webhook processing error" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
