/**
 * Auth page
 *
 * Provides both sign-in and sign-up flows on a single screen using tabs.
 * Sign in accepts either an email or a username plus a password.
 * Sign up requires a unique username, email, and password.
 */

import { useState, type FormEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { z } from "zod";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

/** Validation schema for the sign-up form. */
const signUpSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "اسم المستخدم قصير جدا")
    .max(20, "اسم المستخدم طويل جدا")
    .regex(/^[a-zA-Z0-9_]+$/, "احرف انجليزية وارقام فقط"),
  email: z.string().trim().email("بريد غير صالح").max(255),
  password: z.string().min(6, "كلمة المرور قصيرة").max(72),
});

const signInSchema = z.object({
  identifier: z.string().trim().min(1, "ادخل البريد او اسم المستخدم"),
  password: z.string().min(1, "ادخل كلمة المرور"),
});

export default function AuthPage() {
  const navigate = useNavigate();
  const { signIn, signUp } = useAuth();
  const [loading, setLoading] = useState(false);

  // Sign in form state
  const [identifier, setIdentifier] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  // Sign up form state
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = signInSchema.safeParse({ identifier, password: signInPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    try {
      await signIn(parsed.data.identifier, parsed.data.password);
      toast.success("اهلا بعودتك");
      navigate("/lab");
    } catch (err) {
      const message = err instanceof Error ? err.message : "تعذر تسجيل الدخول";
      toast.error(message.includes("Invalid") ? "بيانات الدخول غير صحيحة" : message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = signUpSchema.safeParse({ username, email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    try {
      await signUp({
        email: parsed.data.email,
        username: parsed.data.username,
        password: parsed.data.password,
      });
      toast.success("تم انشاء الحساب بنجاح");
      navigate("/lab");
    } catch (err) {
      const message = err instanceof Error ? err.message : "تعذر انشاء الحساب";
      const friendly = message.includes("registered")
        ? "هذا البريد مسجل مسبقا"
        : message;
      toast.error(friendly);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <Link to="/" className="flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary shadow-glow">
            <Sparkles className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold">StudentAI</span>
        </Link>

        <Card className="border-border/60 shadow-soft">
          <CardHeader className="text-center">
            <CardTitle>مرحبا بك</CardTitle>
            <CardDescription>سجل الدخول لحفظ ملخصاتك ومتابعة تقدمك</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="mb-6 grid w-full grid-cols-2">
                <TabsTrigger value="signin">تسجيل الدخول</TabsTrigger>
                <TabsTrigger value="signup">حساب جديد</TabsTrigger>
              </TabsList>

              <TabsContent value="signin">
                <form className="space-y-4" onSubmit={handleSignIn}>
                  <div className="space-y-2">
                    <Label htmlFor="identifier">البريد او اسم المستخدم</Label>
                    <Input
                      id="identifier"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="username"
                      autoComplete="username"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">كلمة المرور</Label>
                    <Input
                      id="signin-password"
                      type="password"
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "..." : "دخول"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup">
                <form className="space-y-4" onSubmit={handleSignUp}>
                  <div className="space-y-2">
                    <Label htmlFor="username">اسم المستخدم</Label>
                    <Input
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="username"
                      autoComplete="username"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">البريد الالكتروني</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">كلمة المرور</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "..." : "انشاء حساب"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}