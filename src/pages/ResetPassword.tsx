import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SEO } from "@/components/SEO";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Lock, Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import logoDark from "@/assets/logo-dark.png";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hasRecoveryToken, setHasRecoveryToken] = useState(false);
  const { passwordRecovery, clearPasswordRecovery } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    // Supabase puts the recovery token in the URL hash
    const hash = window.location.hash;
    if (new URLSearchParams(hash.slice(1)).get("type") === "recovery") {
      setHasRecoveryToken(true);
    }
    // Also listen for the auth state change to confirm session is in recovery mode
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setHasRecoveryToken(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const recoveryReady = hasRecoveryToken || passwordRecovery;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (loading || !recoveryReady) return;
    if (password.length < 8) {
      setFormError("Use at least 8 characters.");
      toast({ title: "Password too short", description: "Use at least 8 characters.", variant: "destructive" });
      return;
    }
    if (password !== confirm) {
      setFormError("Passwords do not match.");
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormError(error.message);
        toast({ title: "Update failed", description: error.message, variant: "destructive" });
      } else {
        clearPasswordRecovery();
        setDone(true);
        toast({ title: "Password updated", description: "You can now sign in with your new password." });
        setTimeout(() => navigate("/sign-in"), 1500);
      }
    } catch {
      setFormError("Unable to connect. Please try again.");
      toast({ title: "Update failed", description: "Unable to connect. Please try again.", variant: "destructive" });
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Reset Password | Silicon Edge Consulting" description="Choose a new password for your Silicon Edge account." />
      <Header />
      <section className="pt-28 pb-20">
        <div className="container mx-auto px-4 max-w-md">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-card rounded-2xl border border-border p-8 shadow-xl shadow-primary/5"
          >
            <div className="text-center mb-8">
              <img src={logoDark} alt="Silicon Edge" className="h-10 w-auto mx-auto mb-4" />
              <h1 className="font-heading text-2xl font-bold">
                Reset password<span className="text-gold">.</span>
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                {done
                  ? "All set! Redirecting you to sign in…"
                  : recoveryReady
                    ? "Choose a new password for your account."
                    : "Open the reset link from your email to land here with the right token."}
              </p>
            </div>

            {done ? (
              <div className="flex flex-col items-center gap-3 py-6">
                <CheckCircle2 className="h-12 w-12 text-primary" />
                <p className="text-sm text-muted-foreground">Password updated successfully.</p>
              </div>
            ) : (
              <form className="space-y-4" onSubmit={handleSubmit}>
                {formError && (
                  <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}
                <div>
                  <label className="text-sm font-medium mb-1.5 block">New password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type={show ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShow(!show)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Toggle password visibility"
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium mb-1.5 block">Confirm password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <input
                      type={show ? "text" : "password"}
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      required
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full" size="lg" disabled={loading || !recoveryReady}>
                  {loading ? "Updating…" : "Update password"} <ArrowRight className="ml-2 h-4 w-4" />
                </Button>

                {!recoveryReady && (
                  <p className="text-center text-xs text-muted-foreground">
                    Link expired or missing?{" "}
                    <Link to="/forgot-password" className="font-medium text-primary hover:underline">
                      Request a new reset link
                    </Link>
                  </p>
                )}
              </form>
            )}
          </motion.div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
