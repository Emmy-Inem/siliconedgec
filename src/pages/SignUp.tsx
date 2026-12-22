import { SEO } from "@/components/SEO";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Mail, Lock, User, ArrowRight, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { appleSignInAvailable, signInWithSocialProvider } from "@/integrations/supabase/socialAuth";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import logoDark from "@/assets/logo-dark.png";
import { safeAuthRedirect, rememberAuthRedirect } from "@/lib/auth-redirect";
import { trackJourney } from "@/lib/journey-tracking";

const signUpSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name").max(80, "Name is too long"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address").max(254),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(128, "Password is too long")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/[0-9]/, "Include at least one number"),
});

export default function SignUp() {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [formError, setFormError] = useState<{ message: string; existingAccount?: boolean } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const redirectTo = (() => {
    const fromQuery = searchParams.get("redirect") ?? searchParams.get("next");
    if (fromQuery) return safeAuthRedirect(fromQuery);
    try {
      return safeAuthRedirect(sessionStorage.getItem("sec_post_auth_redirect"));
    } catch {
      return "";
    }
  })();
  const redirectQS = redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : "";
  const emailRedirect = window.location.origin;

  if (user) {
    return <Navigate to={redirectTo || "/"} replace />;
  }

  const handleResendConfirmation = async () => {
    if (resending || !pendingEmail) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: pendingEmail,
        options: { emailRedirectTo: emailRedirect },
      });
      if (error) {
        toast({
          title: "Couldn't resend yet",
          description: "Check your inbox and spam folder, or wait a minute before requesting another link.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Confirmation link sent",
          description: `We sent another link to ${pendingEmail}.`,
        });
      }
    } catch {
      toast({ title: "Couldn't resend", description: "Unable to connect. Please try again.", variant: "destructive" });
    } finally {
      setResending(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    const parsed = signUpSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      void trackJourney("signup_error", "validation");
      const errs: { name?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0] as "name" | "email" | "password";
        if (!errs[k]) errs[k] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }
    if (loading) return;
    setLoading(true);
    rememberAuthRedirect(redirectTo);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          data: { full_name: parsed.data.name },
          emailRedirectTo: emailRedirect,
        },
      });
      if (error) {
        void trackJourney("signup_error", "authentication");
        const existingAccount = /already registered|already exists/i.test(error.message);
        const message = existingAccount
          ? "An account with this email already exists. Sign in instead or continue with Google."
          : error.message;
        setFormError({ message, existingAccount });
        toast({ title: "Sign up failed", description: message, variant: "destructive" });
      } else {
        void trackJourney("signup_submitted");
        // If a session was created immediately (auto-confirm or OAuth), honor the redirect now.
        if (data.session) {
          try { sessionStorage.removeItem("sec_post_auth_redirect"); } catch {}
          toast({ title: "Welcome!", description: "Your account is ready." });
          navigate(redirectTo || "/");
        } else {
          // Stay on a dedicated confirmation state instead of bouncing straight to /sign-in,
          // which would fail with "Email not confirmed" if submitted immediately.
          setPendingEmail(parsed.data.email);
          toast({ title: "Account created!", description: "Check your email to confirm your account." });
        }
      }
    } catch {
      const message = "Unable to connect. Please try again.";
      setFormError({ message });
      toast({ title: "Sign up failed", description: message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  const handleGoogleSignUp = async () => {
    if (loading) return;
    setFormError(null);
    setLoading(true);
    rememberAuthRedirect(redirectTo);
    try {
      const { error } = await signInWithSocialProvider("google", emailRedirect);
      if (error) {
        const message = String(error);
        setFormError({ message });
        toast({ title: "Google sign up failed", description: message, variant: "destructive" });
      }
    } catch {
      const message = "Unable to connect. Please try again.";
      setFormError({ message });
      toast({ title: "Google sign up failed", description: message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  const handleAppleSignUp = async () => {
    if (loading) return;
    setFormError(null);
    setLoading(true);
    rememberAuthRedirect(redirectTo);
    try {
      const { error } = await signInWithSocialProvider("apple", emailRedirect);
      if (error) {
        const message = String(error);
        setFormError({ message });
        toast({ title: "Apple sign up failed", description: message, variant: "destructive" });
      }
    } catch {
      const message = "Unable to connect. Please try again.";
      setFormError({ message });
      toast({ title: "Apple sign up failed", description: message, variant: "destructive" });
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Create Your Free Account" description="Create a free Silicon Edge account to join live, instructor-led AI, Cloud and DevOps training." />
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
                {pendingEmail ? "Check your email" : "Create your account"}
                <span className="text-gold">.</span>
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                {pendingEmail
                  ? `We sent a confirmation link to ${pendingEmail}`
                  : "Start your tech journey with Silicon Edge"}
              </p>
            </div>

            {pendingEmail ? (
              <div role="status" className="space-y-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Open the link in your inbox to activate your account and sign in right away. If you do not see it within a minute, check your Spam or Promotions folder.
                </p>
                <div className="space-y-2.5 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full"
                    disabled={resending}
                    onClick={handleResendConfirmation}
                  >
                    {resending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Resend confirmation email
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full"
                    disabled={loading}
                    onClick={handleGoogleSignUp}
                  >
                    <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                    Continue with Google instead
                  </Button>
                  <Button asChild size="lg" className="w-full">
                    <Link to={`/sign-in${redirectQS}`}>
                      Go to Sign In <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
            <>
            <form className="space-y-4" onSubmit={handleSignUp} noValidate>
              <div className={appleSignInAvailable ? "grid grid-cols-2 gap-2" : "grid"}>
                <Button type="button" variant="outline" size="lg" disabled={loading} onClick={handleGoogleSignUp}>
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                  {appleSignInAvailable ? "Google" : "Continue with Google"}
                </Button>
                {appleSignInAvailable && <Button type="button" variant="outline" size="lg" disabled={loading} onClick={handleAppleSignUp}>
                  <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24" fill="currentColor"><path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/></svg>
                  Apple
                </Button>}
              </div>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-card px-3 text-muted-foreground">or continue with email</span>
                </div>
              </div>

              {formError && (
                <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive space-y-1.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">{formError.message}</p>
                  </div>
                  {formError.existingAccount && (
                    <p className="pl-6">
                      <Link to={`/sign-in${redirectQS}`} className="font-semibold underline underline-offset-2">
                        Go to Sign In
                      </Link>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="text-sm font-medium mb-1.5 block">Full Name</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => { setName(e.target.value); if (fieldErrors.name) setFieldErrors((f) => ({ ...f, name: undefined })); if (formError) setFormError(null); }}
                    placeholder="John Doe"
                    required
                    autoComplete="name"
                    aria-invalid={!!fieldErrors.name}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                {fieldErrors.name && <p className="mt-1.5 text-xs text-destructive">{fieldErrors.name}</p>}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined })); if (formError) setFormError(null); }}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    aria-invalid={!!fieldErrors.email}
                    className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                {fieldErrors.email && <p className="mt-1.5 text-xs text-destructive">{fieldErrors.email}</p>}
              </div>

              <div>
                <label className="text-sm font-medium mb-1.5 block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined })); if (formError) setFormError(null); }}
                    placeholder="••••••••"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    aria-invalid={!!fieldErrors.password}
                    className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p className="mt-1.5 text-xs text-destructive">{fieldErrors.password}</p>
                ) : (
                  <p className="mt-1.5 text-xs text-muted-foreground">At least 8 characters with a letter and a number.</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading ? "Creating account..." : "Create Account"} <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <p className="text-xs text-muted-foreground text-center mt-4">
              By signing up, you agree to our Terms of Service and Privacy Policy.
            </p>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link to={`/sign-in${redirectQS}`} className="text-primary font-medium hover:underline">Sign in</Link>
              </p>
            </div>
            </>
            )}
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
