import { FlexiblePaymentButton } from "@/components/FlexiblePaymentButton";
import { CheckoutTerms, PAYMENT_TERMS_VERSION } from "@/components/CheckoutTerms";
import { useCheckoutRedirect } from "@/hooks/useCheckoutRedirect";
import { initializeCheckout } from "@/lib/initialize-checkout";
import { WalletCheckoutButton } from "@/components/WalletCheckoutButton";
import { getStoredUtmParams } from "@/hooks/useUtmTracking";
import { readFunctionError } from "@/lib/function-error";
import { useState, useEffect } from "react";
import { SEO } from "@/components/SEO";
import { Link, useNavigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppFAB } from "@/components/WhatsAppFAB";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { getStoredAffiliateCode } from "@/components/AffiliateTracker";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ShoppingCart, Trash2, Loader2, ArrowLeft, ShoppingBag, Tag, CheckCircle2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { trackLead } from "@/lib/track-lead";
import { downloadReceiptPdf } from "@/lib/receipt-pdf";
import { tikTokEvent, metaEvent, googleAdsConversion, setGoogleAdsUserData } from "@/lib/analytics";
import { usePublicAccessMode } from "@/hooks/usePublicAccessMode";
import { trackJourney } from "@/lib/journey-tracking";
import { resolveMediaUrl } from "@/lib/media-url";

export default function Cart() {
  const { items, count, total, removeFromCart, clearCart, loading, refresh } = useCart();
  const { user } = useAuth();
  const { data: publicAccess } = usePublicAccessMode();
  const { format: formatPrice, currency, convert, ready } = useLocalizedPrice();
  const navigate = useNavigate();
  const { redirect: redirectToCheckout, confirmation: currencyConfirmation } = useCheckoutRedirect();
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);


  // Promo code state
  const [promoInput, setPromoInput] = useState("");
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    id: string; code: string; discount_type: string; discount_value: number;
  } | null>(null);

  const discountAmount = appliedPromo
    ? appliedPromo.discount_type === "percentage"
      ? Math.round((total * appliedPromo.discount_value) / 100 * 100) / 100
      : Math.min(appliedPromo.discount_value, total)
    : 0;
  const finalTotal = Math.max(0, Math.round((total - discountAmount) * 100) / 100);

  const applyPromo = async () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoLoading(true);
    setPromoError("");
    try {
      const { data: rows, error } = await (supabase.rpc as any)("validate_promo_code", { p_code: code });
      if (error) throw error;
      const data = Array.isArray(rows) ? rows[0] : rows;
      if (!data) { setPromoError("Invalid or expired promo code"); window.__lovableEvents?.track?.("project.promo_code_failed", { reason: "invalid" }); return; }
      if (data.expires_at && new Date(data.expires_at) < new Date()) { setPromoError("This promo code has expired"); window.__lovableEvents?.track?.("project.promo_code_failed", { reason: "expired" }); return; }
      if (data.max_uses && data.usage_count >= data.max_uses) { setPromoError("This promo code has reached its usage limit"); window.__lovableEvents?.track?.("project.promo_code_failed", { reason: "limit_reached" }); return; }
      const scope: string[] = Array.isArray(data.course_ids) ? data.course_ids : [];
      if (scope.length > 0) {
        const cartCourseIds = items.map((i) => i.course_id);
        const allInScope = cartCourseIds.every((id) => scope.includes(id));
        if (!allInScope) {
          setPromoError("This promo code doesn't apply to one or more courses in your cart");
          window.__lovableEvents?.track?.("project.promo_code_failed", { reason: "not_applicable" });
          return;
        }
      }
      setAppliedPromo({
        id: data.id, code: data.code,
        discount_type: data.discount_type, discount_value: data.discount_value,
      });
      toast({ title: "Promo applied", description: `Code ${data.code} unlocked.` });
    } catch {
      setPromoError("Failed to validate promo code");
    } finally {
      setPromoLoading(false);
    }
  };

  const removePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError("");
  };

  // After Paystack or Stripe redirect: ?reference=... or ?session_id=... -> verify and issue receipt
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    const sessionId = params.get("session_id");
    const isStripe = params.get("stripe") === "1" || !!sessionId;

    if ((!reference && !sessionId) || !user) return;

    (async () => {
      setProcessing(true);
      try {
        const verifyFunction = isStripe ? "stripe-cart-verify" : "paystack-cart-verify";
        const payload = isStripe ? { session_id: sessionId, reference } : { reference };
        const { data, error } = await supabase.functions.invoke(verifyFunction, { body: payload });
        if (error) throw await readFunctionError(error);
        if (data?.pending) {
          toast({ title: "Payment processing", description: data.message });
          return;
        }
        if (!data?.verified) {
          void trackJourney("checkout_error", "payment_verification");
          toast({ title: "Payment not completed", description: data?.message ?? "Please try again.", variant: "destructive" });
          return;
        }
        // Build receipt
        const courseIds: string[] = data.course_ids ?? [];
        const { data: courses } = await supabase.from("courses").select("id, title, price, discount_price").in("id", courseIds);
        const lineAmounts: Record<string, number> = data.line_amounts ?? {};
        const lines = (courses ?? []).map((c: any) => ({
          title: c.title,
          amount: lineAmounts[c.id] !== undefined
            ? Number(lineAmounts[c.id])
            : Number(c.price),
        }));
        const resolvedCurrency = data.currency || (isStripe ? "USD" : "NGN");
        const receiptTotal = Number(data.total ?? lines.reduce((s, l) => s + l.amount, 0));

        downloadReceiptPdf({
          reference: reference || data.reference || sessionId || "RECEIPT",
          customerName: user.user_metadata?.full_name ?? "",
          customerEmail: user.email ?? "",
          lines,
          total: receiptTotal,
          currency: resolvedCurrency,
        });

        // TikTok conversion: paid checkout completed.
        tikTokEvent("CompletePayment", {
          content_type: "product_group",
          contents: lines.map((l, i) => ({
            content_id: courseIds[i],
            content_name: l.title,
            quantity: 1,
            price: l.amount,
          })),
          value: receiptTotal,
          currency: resolvedCurrency,
          description: reference || sessionId,
        });

        // Meta Pixel: paid checkout
        metaEvent("Purchase", {
          content_ids: courseIds,
          content_type: "product",
          contents: lines.map((l, i) => ({
            id: courseIds[i],
            quantity: 1,
            item_price: l.amount,
          })),
          value: receiptTotal,
          currency: resolvedCurrency,
          order_id: reference || sessionId,
        });

        // Google Ads conversion
        void setGoogleAdsUserData({
          email: user.email,
          phone: (user.user_metadata as any)?.phone ?? null,
        });
        googleAdsConversion("Purchase", {
          value: receiptTotal,
          currency: resolvedCurrency,
          transaction_id: reference || sessionId,
          items: lines.map((l, i) => ({ id: courseIds[i], name: l.title, price: l.amount })),
        });

        // Internal attribution
        for (const cid of courseIds) {
          await trackLead({
            formType: "paid_enrollment",
            formData: { course_id: cid, order_ref: reference || sessionId, amount: data.total },
          }).catch(() => {});
        }
        await refresh();
        toast({
          title: "Payment confirmed",
          description: `Receipt downloading. Thank you for your purchase!`,
        });
        navigate("/dashboard", { replace: true });
      } catch (e: any) {
        void trackJourney("checkout_error", "payment_verification");
        toast({ title: "Verification failed", description: e?.message ?? "Try again.", variant: "destructive" });
      } finally {
        setProcessing(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => { setTermsAccepted(false); }, [finalTotal, currency, items.map(item => item.course_id).join(",")]);

  const handleCheckout = (walletCheckout = false) => {
    if (!termsAccepted) return;
    if (!user && !publicAccess) { navigate("/sign-in"); return; }
    if (!user && publicAccess) {
      toast({ title: "Sign in to checkout", description: "Public access lets you browse - sign in to complete a purchase." });
      navigate("/sign-in");
      return;
    }

    handlePaidCheckout(walletCheckout);
  };

  const handlePaidCheckout = async (walletCheckout = false) => {
    setProcessing(true);
    try {
      const { getStoredUtmParams } = await import("@/hooks/useUtmTracking");
      const utm = getStoredUtmParams();
      const checkoutCurrency = currency;

      tikTokEvent("InitiateCheckout", {
        content_type: "product_group",
        contents: items.map((i) => ({ content_id: i.course_id, quantity: 1 })),
        value: convert(finalTotal),
        currency: checkoutCurrency,
      });
      metaEvent("InitiateCheckout", {
        content_ids: items.map((i) => i.course_id),
        content_type: "product",
        num_items: items.length,
        value: convert(finalTotal),
        currency: checkoutCurrency,
      });
      googleAdsConversion("InitiateCheckout", {
        value: convert(finalTotal),
        currency: checkoutCurrency,
        items: items.map((i) => ({ id: i.course_id, quantity: 1 })),
      });

      const data = await initializeCheckout({
          wallet_checkout: walletCheckout,
          terms_accepted: termsAccepted, terms_version: PAYMENT_TERMS_VERSION,
          course_ids: items.map((i) => i.course_id),
          currency,
          callback_url: `${window.location.origin}/cart`,
          cancel_url: `${window.location.origin}/cart`,
          utm,
          promo_code_id: appliedPromo?.id ?? null,
          affiliate_code: getStoredAffiliateCode(),
      });
      if (data?.free) {
        await clearCart();
        toast({ title: "Enrolled successfully!" });
        navigate("/dashboard");
        return;
      }
      if (data?.authorization_url) {
        redirectToCheckout(data, currency);
        setProcessing(false);
        return;
      }
      throw new Error("Unexpected response from payment provider");
    } catch (e: any) {
      const msg = e?.message ?? "Try again.";
      const notConfigured = /(paystack|stripe)/i.test(msg) && /not configured|secret/i.test(msg);
      toast({
        title: notConfigured ? "Checkout temporarily unavailable" : "Checkout failed",
        description: notConfigured
          ? "Payments are being set up. Please check back shortly or contact support."
          : msg,
        variant: "destructive",
      });
      setProcessing(false);
    }
  };

  const handleFreeEnroll = async () => {
    if (!user) return;
    setProcessing(true);
    const courseIds: string[] = [];
    for (const item of items) {
      await supabase.from("enrollments").upsert(
        { user_id: user.id, course_id: item.course_id, payment_status: "confirmed", progress_percentage: 0 },
        { onConflict: "user_id,course_id" }
      ).select();
      courseIds.push(item.course_id);
    }

    // Track lead with UTM attribution (UTMs auto-attached by trackLead)
    for (const courseId of courseIds) {
      await trackLead({ formType: "enrollment", formData: { course_id: courseId } });
    }
    // TikTok conversion: free enrollment counts as a CompleteRegistration.
    tikTokEvent("CompleteRegistration", {
      content_type: "product_group",
      contents: courseIds.map((id) => ({ content_id: id, quantity: 1 })),
      value: 0,
      currency: "NGN",
    });
    metaEvent("CompleteRegistration", {
      content_ids: courseIds,
      content_type: "product",
      value: 0,
      currency: "NGN",
    });
    void setGoogleAdsUserData({
      email: user?.email,
      phone: (user?.user_metadata as any)?.phone ?? null,
    });
    googleAdsConversion("CompleteRegistration", {
      value: 0,
      currency: "NGN",
      items: courseIds.map((id) => ({ id })),
    });

    await clearCart();
    setProcessing(false);
    toast({ title: "Enrolled successfully!", description: "You can now access your courses from the dashboard." });
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Your Cart | Silicon Edge Consulting" description="Review the courses in your cart and choose how to pay." />
      <Header />

      <section className="bg-hero gradient-mesh pt-28 pb-12 relative overflow-hidden">
        <div className="noise-overlay" />
        <div className="container mx-auto px-4">
          <Link to="/courses" className="inline-flex items-center text-hero-muted hover:text-primary text-sm mb-5 transition-colors">
            <ArrowLeft className="h-4 w-4 mr-1" /> Continue Shopping
          </Link>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.85fr)] lg:items-end">
            <div>
              <h1 className="font-heading text-3xl md:text-5xl font-bold text-hero flex flex-wrap items-center gap-3">
                <ShoppingCart className="h-8 w-8" />
                Your Cart
                {count > 0 && <span className="text-lg text-hero-muted font-normal">({count} course{count !== 1 ? "s" : ""})</span>}
              </h1>
              <p className="text-hero-muted text-lg mt-3 max-w-2xl">Review your selected programs, confirm your total, and head to checkout when you’re ready.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md p-5 md:p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-hero-muted text-xs uppercase tracking-[0.18em] mb-1">Order snapshot</p>
                  <p className="font-heading text-2xl text-hero">{formatPrice(total)}</p>
                </div>
                <div className="h-12 w-12 rounded-2xl bg-white/10 flex items-center justify-center">
                  <ShoppingBag className="h-6 w-6 text-hero-muted" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                  <p className="text-hero-muted text-[11px] uppercase tracking-[0.16em]">Items</p>
                  <p className="mt-1 font-heading text-xl text-hero">{count}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-3">
                  <p className="text-hero-muted text-[11px] uppercase tracking-[0.16em]">Currency</p>
                  <p className="mt-1 font-heading text-xl text-hero">{ready ? currency : "…"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-10 page-transition">
        <div className="container mx-auto px-4">
          {loading ? (
            <div className="text-center py-20">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
            </div>
          ) : count === 0 ? (
            <div className="text-center py-20 glass-card rounded-3xl border border-border/60 shadow-[0_18px_50px_-24px_hsl(var(--foreground)/0.35)]">
              <ShoppingBag className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <h2 className="font-heading text-xl font-semibold mb-2">Your cart is empty</h2>
              <p className="text-muted-foreground mb-6">Browse our courses and add some to your cart.</p>
              <Button asChild><Link to="/courses">Browse Courses</Link></Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Cart Items */}
              <div className="lg:col-span-2 space-y-4">
                {items.map((item, i) => (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                      className="flex gap-4 glass-card rounded-2xl border border-border/60 p-4 hover:shadow-[0_18px_50px_-24px_hsl(var(--foreground)/0.35)] transition-shadow"
                  >
                    <div className="w-28 h-20 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                      {item.course?.thumbnail_url ? (
                        <img src={resolveMediaUrl(item.course.thumbnail_url) ?? item.course.thumbnail_url} alt={item.course.title} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">No image</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link to={`/courses/${item.course_id}`} className="font-heading font-semibold text-sm hover:text-primary transition-colors line-clamp-2">
                        {item.course?.title}
                      </Link>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.course?.instructor?.name ?? "Instructor"}
                      </p>
                      <p className="font-heading font-bold text-primary mt-2 text-sm">
                        {formatPrice(Number(item.course?.price ?? 0))}
                      </p>
                    </div>
                    <button
                      onClick={() => removeFromCart(item.course_id)}
                      className="text-muted-foreground hover:text-destructive transition-colors flex-shrink-0 self-start"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </motion.div>
                ))}
              </div>

              {/* Order Summary */}
              <div className="lg:col-span-1">
                 <div className="glass-card rounded-2xl border border-border/60 p-6 space-y-4 sticky top-24 shadow-[0_18px_50px_-24px_hsl(var(--foreground)/0.35)]">
                  <h3 className="font-heading font-semibold text-lg">Order Summary</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal ({count} course{count !== 1 ? "s" : ""})</span>
                      <span>{formatPrice(total)}</span>
                    </div>
                    {appliedPromo && (
                      <div className="flex justify-between text-primary">
                        <span>Discount ({appliedPromo.code})</span>
                        <span>-{formatPrice(discountAmount)}</span>
                      </div>
                    )}
                  </div>

                  {/* Promo code */}
                  <div className="space-y-2">
                    {appliedPromo ? (
                      <div className="flex items-center justify-between bg-accent/40 border border-accent rounded-lg px-3 py-2.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0" />
                          <span className="text-sm font-medium truncate">
                            {appliedPromo.code} - {appliedPromo.discount_type === "percentage"
                              ? `${appliedPromo.discount_value}% off`
                              : `${formatPrice(appliedPromo.discount_value)} off`}
                          </span>
                        </div>
                        <button onClick={removePromo} className="text-muted-foreground hover:text-foreground flex-shrink-0">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Promo code"
                            value={promoInput}
                            onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(""); }}
                            className="pl-9 uppercase"
                            onKeyDown={(e) => e.key === "Enter" && applyPromo()}
                          />
                        </div>
                        <Button variant="outline" onClick={applyPromo} disabled={!promoInput.trim() || promoLoading}>
                          {promoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                        </Button>
                      </div>
                    )}
                    {promoError && <p className="text-xs text-destructive">{promoError}</p>}
                  </div>

                  <Separator />
                  <div className="flex justify-between font-heading font-bold text-lg">
                    <span>Total</span>
                    <span className="text-primary">{formatPrice(finalTotal)}</span>
                  </div>


                  {finalTotal > 0 && <FlexiblePaymentButton courseIds={items.map(item => item.course_id)} currency={currency} promoCodeId={appliedPromo?.id} disabled={processing || !ready} />}
                  <CheckoutTerms accepted={termsAccepted} onChange={setTermsAccepted} />
                  {finalTotal > 0 && (
                    <WalletCheckoutButton currency={currency} ready={ready} userId={user?.id} disabled={!termsAccepted || !ready || promoLoading} processing={processing} onProcessingChange={setProcessing}
                      request={{ currency, terms_accepted: termsAccepted, terms_version: PAYMENT_TERMS_VERSION, course_ids: items.map(item => item.course_id), promo_code_id: appliedPromo?.id ?? null,
                        affiliate_code: getStoredAffiliateCode(), utm: getStoredUtmParams(),
                        callback_url: `${window.location.origin}/cart`, cancel_url: `${window.location.origin}/cart` }} />
                  )}
                  <Button
                    size="lg"
                    className="w-full gap-2"
                    onClick={() => handleCheckout()}
                    disabled={!termsAccepted || processing || !ready}
                  >
                    {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                    {processing
                      ? "Processing..."
                      : finalTotal === 0
                      ? "Enroll for Free"
                      : `Checkout (${formatPrice(finalTotal)})`}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {currencyConfirmation}
      <Footer />
      <WhatsAppFAB />
    </div>
  );
}
