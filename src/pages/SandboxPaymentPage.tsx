import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, CreditCard, Loader2, ShieldAlert, XCircle } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
  completeLocalSandboxPayment,
  inspectLocalSandboxSession,
  isLocalSandboxRuntime,
} from "@/lib/guest-checkout-client";
import { formatMinorCurrency } from "../../supabase/functions/_shared/guest-checkout-core";

/**
 * Localhost-only payment simulator for safely reviewing success, failure, and cancellation
 * outcomes without live payment credentials. Never reachable in production builds.
 */
export default function SandboxPaymentPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const reference = params.get("reference") || "";
  const token = params.get("token") || "";

  const [session, setSession] = useState<Awaited<ReturnType<typeof inspectLocalSandboxSession>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const allowed = isLocalSandboxRuntime();

  useEffect(() => {
    if (!allowed || !reference || !token) return;
    let active = true;
    inspectLocalSandboxSession({ reference, receiptToken: token })
      .then((data) => {
        if (active) setSession(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load sandbox session.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [allowed, reference, token]);

  if (!allowed) return <Navigate to="/checkout" replace />;

  const trigger = async (outcome: "success" | "failed" | "abandoned") => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await completeLocalSandboxPayment({ reference, receiptToken: token, outcome });
      if (outcome === "abandoned") {
        navigate(`/checkout?course=${encodeURIComponent(session?.courseSlug || "")}&plan=${encodeURIComponent(session?.plan || "full")}&cancelled=1`, { replace: true });
        return;
      }
      navigate(`/checkout/success?reference=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sandbox simulation failed.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-lg px-4 pt-28 pb-44">
        <div className="rounded-2xl border border-amber-500/40 bg-card p-6 shadow-lg sm:p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            Local Payment Sandbox (No Live Charge)
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold text-foreground">
            Simulated Payment Gateway
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose an outcome below to test server-side payment verification, account activation, instalment balance tracking and affiliate attribution locally.
          </p>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : error && !session ? (
            <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>
          ) : session ? (
            <div className="mt-6 space-y-5">
              <dl className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Gateway</dt>
                  <dd className="font-semibold uppercase text-foreground">{session.gateway} (Sandbox)</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Programme</dt>
                  <dd className="font-semibold text-right text-foreground">{session.courseTitle}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="font-heading text-base font-bold text-primary">
                    {formatMinorCurrency(session.payable_today_minor, session.currency)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Customer</dt>
                  <dd className="text-foreground">{session.customerEmailMasked}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Reference</dt>
                  <dd className="font-mono text-xs text-foreground">{session.reference}</dd>
                </div>
                {session.affiliateCode && (
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted-foreground">Affiliate ref</dt>
                    <dd className="font-mono text-xs text-foreground">{session.affiliateCode}</dd>
                  </div>
                )}
              </dl>

              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

              <div className="space-y-3">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 w-full gap-2 font-semibold"
                  disabled={busy}
                  onClick={() => trigger("success")}
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  Simulate Successful Payment
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="destructive"
                  className="h-12 w-full gap-2 font-semibold"
                  disabled={busy}
                  onClick={() => trigger("failed")}
                >
                  <XCircle className="h-4 w-4" />
                  Simulate Failed Payment
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="h-11 w-full gap-2"
                  disabled={busy}
                  onClick={() => trigger("abandoned")}
                >
                  <CreditCard className="h-4 w-4" />
                  Cancel &amp; Return to Checkout
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </main>
      <Footer />
    </div>
  );
}
