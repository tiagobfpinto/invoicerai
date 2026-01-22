import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { FileText, Loader2, Mail, Lock, User, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { checkLeakedPassword, evaluatePassword } from "@/lib/password";

const emailSchema = z.string().email("Please enter a valid email address");
const signInPasswordSchema = z.string().min(1, "Password is required");

const strengthLabels = ["Very weak", "Weak", "Fair", "Good", "Strong"];

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    user,
    loading,
    authEvent,
    isEmailVerified,
    signIn,
    signUp,
    resendEmailConfirmation,
    resetPassword,
    updatePassword,
    signOut,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<"signin" | "signup">("signin");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [isCheckingLeak, setIsCheckingLeak] = useState(false);
  const [leakStatus, setLeakStatus] = useState<"idle" | "safe" | "breached" | "error">("idle");
  const [isResending, setIsResending] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInErrors, setSignInErrors] = useState<{ email?: string; password?: string }>({});

  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState("");
  const [signUpFullName, setSignUpFullName] = useState("");
  const [signUpErrors, setSignUpErrors] = useState<{ email?: string; password?: string; confirmPassword?: string }>({});

  const [recoveryPassword, setRecoveryPassword] = useState("");
  const [recoveryConfirmPassword, setRecoveryConfirmPassword] = useState("");
  const [recoveryErrors, setRecoveryErrors] = useState<{ password?: string; confirmPassword?: string }>({});

  const recoveryMode = authEvent === "PASSWORD_RECOVERY" || searchParams.get("mode") === "recovery";
  const showVerifyNotice = Boolean(user && !isEmailVerified && !recoveryMode);

  const signUpEvaluation = useMemo(
    () => evaluatePassword(signUpPassword, { email: signUpEmail, fullName: signUpFullName }),
    [signUpPassword, signUpEmail, signUpFullName]
  );

  const recoveryEvaluation = useMemo(
    () =>
      evaluatePassword(recoveryPassword, {
        email: user?.email ?? signUpEmail,
        fullName: (user?.user_metadata as { full_name?: string } | undefined)?.full_name,
      }),
    [recoveryPassword, user, signUpEmail]
  );

  useEffect(() => {
    if (user && isEmailVerified && !loading && !recoveryMode) {
      navigate("/dashboard");
    }
  }, [user, isEmailVerified, loading, recoveryMode, navigate]);

  useEffect(() => {
    setLeakStatus("idle");
  }, [signUpPassword, recoveryPassword]);

  useEffect(() => {
    setSignInErrors({});
    setSignUpErrors({});
  }, [activeTab]);

  const validateSignIn = () => {
    const newErrors: { email?: string; password?: string } = {};

    const emailResult = emailSchema.safeParse(signInEmail);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }

    const passwordResult = signInPasswordSchema.safeParse(signInPassword);
    if (!passwordResult.success) {
      newErrors.password = passwordResult.error.errors[0].message;
    }

    setSignInErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateSignUp = () => {
    const newErrors: { email?: string; password?: string; confirmPassword?: string } = {};

    const emailResult = emailSchema.safeParse(signUpEmail);
    if (!emailResult.success) {
      newErrors.email = emailResult.error.errors[0].message;
    }

    if (!signUpEvaluation.isValid) {
      newErrors.password = "Password does not meet the requirements";
    }

    if (signUpPassword !== signUpConfirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setSignUpErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateRecovery = () => {
    const newErrors: { password?: string; confirmPassword?: string } = {};

    if (!recoveryEvaluation.isValid) {
      newErrors.password = "Password does not meet the requirements";
    }

    if (recoveryPassword !== recoveryConfirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setRecoveryErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateSignIn()) return;

    setIsSigningIn(true);
    const { error } = await signIn(signInEmail, signInPassword);

    if (error) {
      if (error.message.includes("Invalid login credentials")) {
        toast.error("Invalid email or password");
      } else if (error.message.toLowerCase().includes("email not confirmed")) {
        toast.error("Please verify your email before signing in.");
      } else {
        toast.error(error.message);
      }
    } else {
      toast.success("Welcome back!");
    }
    setIsSigningIn(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateSignUp()) return;

    setIsSigningUp(true);
    setIsCheckingLeak(true);
    setLeakStatus("idle");

    try {
      try {
        const leakCheck = await checkLeakedPassword(signUpPassword);
        if (leakCheck.breached) {
          setLeakStatus("breached");
          setSignUpErrors({ password: "This password appears in a data breach. Choose another." });
          toast.error("This password appears in a data breach. Choose another.");
          return;
        }
        setLeakStatus("safe");
      } catch (error) {
        setLeakStatus("error");
        toast.error("Unable to verify password safety. Please try again.");
        return;
      } finally {
        setIsCheckingLeak(false);
      }

      const { error } = await signUp(signUpEmail, signUpPassword, signUpFullName);

      if (error) {
        if (error.message.includes("already registered")) {
          toast.error("This email is already registered. Please sign in instead.");
        } else {
          toast.error(error.message);
        }
      } else {
        toast.success("Account created! Check your email to verify your account.");
        setActiveTab("signin");
        setSignUpPassword("");
        setSignUpConfirmPassword("");
      }
    } finally {
      setIsSigningUp(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user?.email) return;
    setIsResending(true);
    const { error } = await resendEmailConfirmation(user.email);
    if (error) {
      toast.error("Unable to resend verification email. Please try again.");
    } else {
      toast.success("Verification email sent.");
    }
    setIsResending(false);
  };

  const handlePasswordReset = async () => {
    const emailResult = emailSchema.safeParse(signInEmail);
    if (!emailResult.success) {
      setSignInErrors({ email: emailResult.error.errors[0].message });
      return;
    }

    setIsResetting(true);
    const { error } = await resetPassword(signInEmail);
    if (error) {
      toast.error("Unable to send reset email. Please try again.");
    } else {
      toast.success("If an account exists, a reset link is on the way.");
    }
    setIsResetting(false);
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateRecovery()) return;

    setIsUpdatingPassword(true);
    setIsCheckingLeak(true);
    setLeakStatus("idle");

    try {
      try {
        const leakCheck = await checkLeakedPassword(recoveryPassword);
        if (leakCheck.breached) {
          setLeakStatus("breached");
          setRecoveryErrors({ password: "This password appears in a data breach. Choose another." });
          toast.error("This password appears in a data breach. Choose another.");
          return;
        }
        setLeakStatus("safe");
      } catch (error) {
        setLeakStatus("error");
        toast.error("Unable to verify password safety. Please try again.");
        return;
      } finally {
        setIsCheckingLeak(false);
      }

      const { error } = await updatePassword(recoveryPassword);
      if (error) {
        toast.error(error.message);
      } else {
        toast.success("Password updated. You can continue.");
        navigate("/dashboard");
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const strengthIndex = Math.min(strengthLabels.length - 1, signUpEvaluation.score);
  const strengthLabel = strengthLabels[strengthIndex];
  const strengthValue = (signUpEvaluation.score / 4) * 100;

  const recoveryStrengthIndex = Math.min(strengthLabels.length - 1, recoveryEvaluation.score);
  const recoveryStrengthLabel = strengthLabels[recoveryStrengthIndex];
  const recoveryStrengthValue = (recoveryEvaluation.score / 4) * 100;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 gradient-surface">
      <div className="mb-8 text-center animate-fade-in">
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="p-2 rounded-xl gradient-primary">
            <FileText className="h-8 w-8 text-primary-foreground" />
          </div>
        </div>
        <h1 className="text-3xl font-bold text-foreground">InvoiceAI</h1>
        <p className="text-muted-foreground mt-1">Smart invoice tracking for teams</p>
      </div>

      <Card className="w-full max-w-md animate-slide-up shadow-lg">
        <CardHeader className="text-center pb-4">
          <CardTitle>{recoveryMode ? "Reset password" : "Welcome"}</CardTitle>
          <CardDescription>
            {recoveryMode
              ? "Choose a new password to regain access."
              : "Sign in to your account or create a new one"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recoveryMode ? (
            <form onSubmit={handlePasswordUpdate} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="recovery-password">New password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="recovery-password"
                    type="password"
                    placeholder="********"
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    className="pl-10"
                    autoComplete="new-password"
                    required
                  />
                </div>
                {recoveryErrors.password && <p className="text-sm text-destructive">{recoveryErrors.password}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="recovery-confirm">Confirm password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="recovery-confirm"
                    type="password"
                    placeholder="********"
                    value={recoveryConfirmPassword}
                    onChange={(e) => setRecoveryConfirmPassword(e.target.value)}
                    className="pl-10"
                    autoComplete="new-password"
                    required
                  />
                </div>
                {recoveryErrors.confirmPassword && (
                  <p className="text-sm text-destructive">{recoveryErrors.confirmPassword}</p>
                )}
              </div>

              <div className="space-y-3 rounded-lg border border-border/60 p-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Password strength</span>
                  <span className="font-medium text-foreground">{recoveryStrengthLabel}</span>
                </div>
                <Progress value={recoveryStrengthValue} />
                <ul className="space-y-1 text-xs">
                  {recoveryEvaluation.requirements.map((req) => (
                    <li
                      key={req.id}
                      className={`flex items-center gap-2 ${req.passed ? "text-emerald-600" : "text-muted-foreground"}`}
                    >
                      {req.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      <span>{req.label}</span>
                    </li>
                  ))}
                </ul>
                {leakStatus === "breached" && (
                  <p className="text-xs text-destructive">This password appears in a data breach.</p>
                )}
                {leakStatus === "safe" && (
                  <p className="text-xs text-emerald-600">Password not found in known breaches.</p>
                )}
                {leakStatus === "error" && (
                  <p className="text-xs text-destructive">Unable to verify password safety. Try again.</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full gradient-primary text-primary-foreground"
                disabled={isUpdatingPassword || isCheckingLeak}
              >
                {isUpdatingPassword || isCheckingLeak ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Updating password...
                  </>
                ) : (
                  "Update password"
                )}
              </Button>

              <Button type="button" variant="ghost" className="w-full" onClick={() => navigate("/auth")}>
                Back to sign in
              </Button>
            </form>
          ) : showVerifyNotice ? (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Verify your email</AlertTitle>
              <AlertDescription>
                <p>We sent a verification link to {user?.email}. Please verify to continue.</p>
                <div className="mt-4 flex flex-col gap-2">
                  <Button onClick={handleResendVerification} disabled={isResending}>
                    {isResending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Resend verification email"
                    )}
                  </Button>
                  <Button variant="outline" onClick={signOut}>
                    Sign out
                  </Button>
                </div>
              </AlertDescription>
            </Alert>
          ) : (
            <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "signin" | "signup")}>
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="signin">Sign In</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signin-email"
                        type="email"
                        placeholder="you@example.com"
                        value={signInEmail}
                        onChange={(e) => setSignInEmail(e.target.value)}
                        className="pl-10"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                    </div>
                    {signInErrors.email && <p className="text-sm text-destructive">{signInErrors.email}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signin-password"
                        type="password"
                        placeholder="********"
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        className="pl-10"
                        autoComplete="current-password"
                        required
                      />
                    </div>
                    {signInErrors.password && <p className="text-sm text-destructive">{signInErrors.password}</p>}
                  </div>

                  <Button type="submit" className="w-full gradient-primary text-primary-foreground" disabled={isSigningIn}>
                    {isSigningIn ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      "Sign In"
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="link"
                    className="w-full text-muted-foreground"
                    onClick={handlePasswordReset}
                    disabled={isResetting}
                  >
                    {isResetting ? "Sending reset link..." : "Forgot password?"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-name"
                        type="text"
                        placeholder="John Doe"
                        value={signUpFullName}
                        onChange={(e) => setSignUpFullName(e.target.value)}
                        className="pl-10"
                        autoComplete="name"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="you@example.com"
                        value={signUpEmail}
                        onChange={(e) => setSignUpEmail(e.target.value)}
                        className="pl-10"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                      />
                    </div>
                    {signUpErrors.email && <p className="text-sm text-destructive">{signUpErrors.email}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-password"
                        type="password"
                        placeholder="********"
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        className="pl-10"
                        autoComplete="new-password"
                        required
                      />
                    </div>
                    {signUpErrors.password && <p className="text-sm text-destructive">{signUpErrors.password}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm">Confirm Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="signup-confirm"
                        type="password"
                        placeholder="********"
                        value={signUpConfirmPassword}
                        onChange={(e) => setSignUpConfirmPassword(e.target.value)}
                        className="pl-10"
                        autoComplete="new-password"
                        required
                      />
                    </div>
                    {signUpErrors.confirmPassword && (
                      <p className="text-sm text-destructive">{signUpErrors.confirmPassword}</p>
                    )}
                  </div>

                  <div className="space-y-3 rounded-lg border border-border/60 p-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Password strength</span>
                      <span className="font-medium text-foreground">{strengthLabel}</span>
                    </div>
                    <Progress value={strengthValue} />
                    <ul className="space-y-1 text-xs">
                      {signUpEvaluation.requirements.map((req) => (
                        <li
                          key={req.id}
                          className={`flex items-center gap-2 ${req.passed ? "text-emerald-600" : "text-muted-foreground"}`}
                        >
                          {req.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                          <span>{req.label}</span>
                        </li>
                      ))}
                    </ul>
                    {leakStatus === "breached" && (
                      <p className="text-xs text-destructive">This password appears in a data breach.</p>
                    )}
                    {leakStatus === "safe" && (
                      <p className="text-xs text-emerald-600">Password not found in known breaches.</p>
                    )}
                    {leakStatus === "error" && (
                      <p className="text-xs text-destructive">Unable to verify password safety. Try again.</p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    className="w-full gradient-primary text-primary-foreground"
                    disabled={isSigningUp || isCheckingLeak}
                  >
                    {isSigningUp || isCheckingLeak ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating account...
                      </>
                    ) : (
                      "Create Account"
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
