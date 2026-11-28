import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Sprout, ArrowLeft } from "lucide-react";
import { trackMarketingEvent } from "@/lib/marketing";

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const Auth = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");

  // Check if user is already logged in
  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    const queryParams = new URLSearchParams(window.location.search);

    if (hashParams.get("type") === "recovery" || queryParams.get("mode") === "reset") {
      setIsResettingPassword(true);
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsResettingPassword(true);
      }
    });

    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && !isResettingPassword && queryParams.get("mode") !== "reset" && hashParams.get("type") !== "recovery") {
        navigate("/");
      }
    };
    checkUser();

    return () => subscription.unsubscribe();
  }, [navigate, isResettingPassword]);

  const handleGoogleSignIn = async () => {
    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin },
      });

      if (error) throw error;
      trackMarketingEvent("Login", { method: "google", location: "auth" });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to sign in with Google"));
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get("signup-email") as string;
    const password = formData.get("signup-password") as string;
    const fullName = formData.get("full-name") as string;
    const farmLocation = formData.get("farm-location") as string;
    const farmSize = formData.get("farm-size") as string;
    const contactInfo = formData.get("contact-info") as string;

    if (!email || !password || !fullName) {
      toast.error("Please fill in all required fields");
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            full_name: fullName,
            farm_location: farmLocation,
            farm_size: farmSize,
            contact_info: contactInfo,
          },
        },
      });

      if (error) throw error;

      if (data.user) {
        toast.success("Account created successfully! Welcome to Farm Buddy!");
        trackMarketingEvent("CompleteRegistration", { method: "email", location: "auth" });
        navigate("/");
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to create account"));
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get("signin-email") as string;
    const password = formData.get("signin-password") as string;

    if (!email || !password) {
      toast.error("Please enter your email and password");
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      toast.success("Welcome back!");
      trackMarketingEvent("Login", { method: "email", location: "auth" });
      navigate("/");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to sign in"));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    if (!resetEmail) {
      toast.error("Please enter your email address");
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, {
        redirectTo: `${window.location.origin}/auth?mode=reset`,
      });

      if (error) throw error;

      toast.success("Password reset email sent! Check your inbox.");
      trackMarketingEvent("ForgotPassword", { location: "auth" });
      setShowForgotPassword(false);
      setResetEmail("");
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to send reset email"));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const password = formData.get("new-password") as string;
    const confirmPassword = formData.get("confirm-password") as string;

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      toast.success("Password updated successfully");
      trackMarketingEvent("Login", { method: "password_reset", location: "auth" });
      window.history.replaceState(null, document.title, window.location.pathname);
      navigate("/", { replace: true });
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, "Failed to update password"));
    } finally {
      setLoading(false);
    }
  };

  if (isResettingPassword) {
    return (
      <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[hsl(38_35%_96%)] p-4 sm:p-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(43_62%_52%/0.16),transparent_28%),radial-gradient(circle_at_bottom_left,hsl(153_48%_25%/0.12),transparent_32%)]" />
        <Card className="relative w-full max-w-md overflow-hidden border border-[hsl(38_22%_86%)] bg-card/95 shadow-elevated backdrop-blur">
          <CardHeader className="items-center px-6 pb-3 pt-8 text-center sm:px-10 sm:pt-10">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-farm shadow-elevated">
              <Sprout className="h-8 w-8 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl font-semibold tracking-tight">Choose a New Password</CardTitle>
            <CardDescription className="mt-2 max-w-xs">Enter and confirm a strong password for your farm account.</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 sm:px-10 sm:pb-10">
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="new-password">New Password</Label>
                <Input className="h-12 rounded-xl border-border bg-background/70" id="new-password" name="new-password" type="password" minLength={6} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-password">Confirm New Password</Label>
                <Input className="h-12 rounded-xl border-border bg-background/70" id="confirm-password" name="confirm-password" type="password" minLength={6} required />
              </div>
              <Button type="submit" className="h-12 w-full rounded-xl text-base shadow-card" disabled={loading}>
                {loading ? "Updating..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Forgot Password View
  if (showForgotPassword) {
    return (
      <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[hsl(38_35%_96%)] p-4 sm:p-6">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(43_62%_52%/0.16),transparent_28%),radial-gradient(circle_at_bottom_left,hsl(153_48%_25%/0.12),transparent_32%)]" />
        <Card className="relative w-full max-w-md overflow-hidden border border-[hsl(38_22%_86%)] bg-card/95 shadow-elevated backdrop-blur">
          <CardHeader className="items-center px-6 pb-3 pt-8 text-center sm:px-10 sm:pt-10">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-farm shadow-elevated">
              <Sprout className="h-8 w-8 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl font-semibold tracking-tight">Reset Password</CardTitle>
            <CardDescription className="mt-2">Enter your email to receive a reset link</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8 sm:px-10 sm:pb-10">
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="reset-email">Email</Label>
                <Input
                  className="h-12 rounded-xl border-border bg-background/70"
                  id="reset-email"
                  type="email"
                  placeholder="farmer@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="h-12 w-full rounded-xl text-base shadow-card" disabled={loading}>
                {loading ? "Sending..." : "Send Reset Link"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full rounded-xl"
                onClick={() => setShowForgotPassword(false)}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Sign In
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-[hsl(38_35%_96%)] p-3 sm:p-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_20%,hsl(43_62%_52%/0.18),transparent_20%),radial-gradient(circle_at_85%_80%,hsl(153_48%_25%/0.12),transparent_30%)]" />
      <Card className="relative grid w-full max-w-4xl overflow-hidden border border-[hsl(38_22%_86%)] bg-card/95 p-0 shadow-elevated backdrop-blur md:grid-cols-[0.85fr_1.15fr]">
        <CardHeader className="hidden min-h-[620px] flex-col justify-between overflow-hidden bg-gradient-farm p-10 text-primary-foreground md:flex">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                <Sprout className="h-6 w-6" />
              </div>
              <span className="text-lg font-semibold tracking-tight">FarmBuddy-AI</span>
            </div>
          </div>
          <div className="relative">
            <div className="absolute -left-16 -top-20 h-44 w-44 rounded-full border border-white/10" />
            <div className="absolute -left-8 -top-12 h-28 w-28 rounded-full border border-white/10" />
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.24em] text-white/65">Your farm, in focus</p>
            <CardTitle className="max-w-sm text-4xl font-semibold leading-[1.08] tracking-tight text-white">
              Grow smarter.<br />Every season.
            </CardTitle>
            <CardDescription className="mt-5 max-w-sm text-base leading-7 text-white/75">
              Turn field observations into clear decisions with AI-powered maize planning.
            </CardDescription>
          </div>
          <p className="text-xs text-white/55">Trusted by independent and family farms</p>
        </CardHeader>

        <CardContent className="p-5 sm:p-8 md:p-10">
          <div className="mb-6 flex items-center gap-3 md:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-farm">
              <Sprout className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <p className="font-semibold tracking-tight">FarmBuddy-AI</p>
              <p className="text-xs text-muted-foreground">Your farm companion</p>
            </div>
          </div>

          <Button type="button" variant="outline" className="mb-5 h-12 w-full rounded-xl border-border bg-background/40 text-base font-semibold" onClick={handleGoogleSignIn} disabled={loading}>
            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.75 7.18l7.72 5.99c4.51-4.17 7.07-10.31 7.07-17.64Z" />
              <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 4)" />
              <path fill="#34A853" d="M24 48c6.47 0 11.9-2.13 15.87-5.81l-7.72-5.99c-2.14 1.44-4.88 2.3-8.15 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
            </svg>
            Continue with Google
          </Button>
          <div className="mb-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
            <div className="h-px flex-1 bg-border" />
            <span>or continue with email</span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Tabs defaultValue="signin" className="w-full">
            <TabsList className="mb-5 h-12 w-full rounded-xl bg-muted/80 p-1">
              <TabsTrigger value="signin" className="h-10 flex-1 rounded-lg text-sm">Sign In</TabsTrigger>
              <TabsTrigger value="signup" className="h-10 flex-1 rounded-lg text-sm">Create Account</TabsTrigger>
            </TabsList>
            
            <TabsContent value="signin" className="mt-0">
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email</Label>
                  <Input
                    className="h-12 rounded-xl border-border bg-background/70 px-4"
                    id="signin-email"
                    name="signin-email"
                    type="email"
                    placeholder="farmer@example.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Password</Label>
                  <Input
                    className="h-12 rounded-xl border-border bg-background/70 px-4"
                    id="signin-password"
                    name="signin-password"
                    type="password"
                    required
                  />
                </div>
                <Button type="submit" className="h-12 w-full rounded-xl text-base shadow-card" disabled={loading}>
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  className="h-9 w-full text-sm text-muted-foreground"
                  onClick={() => setShowForgotPassword(true)}
                >
                  Forgot your password?
                </Button>
              </form>
            </TabsContent>
            
            <TabsContent value="signup" className="mt-0">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="full-name">Full Name *</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="full-name" name="full-name" type="text" placeholder="John Farmer" required />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="signup-email">Email *</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="signup-email" name="signup-email" type="email" placeholder="farmer@example.com" required />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="signup-password">Password *</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="signup-password" name="signup-password" type="password" minLength={6} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="farm-location">Farm Location</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="farm-location" name="farm-location" type="text" placeholder="Kansas" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="farm-size">Farm Size</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="farm-size" name="farm-size" type="text" placeholder="50 acres" />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="contact-info">Contact Info</Label>
                    <Input className="h-12 rounded-xl border-border bg-background/70 px-4" id="contact-info" name="contact-info" type="text" placeholder="Phone number" />
                  </div>
                </div>
                <Button type="submit" className="h-12 w-full rounded-xl text-base shadow-card" disabled={loading}>
                  {loading ? "Creating account..." : "Create Account"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;