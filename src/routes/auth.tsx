import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "로그인 · StudyFlow" },
      { name: "description", content: "StudyFlow에 로그인하거나 회원가입하세요." },
      { property: "og:title", content: "로그인 · StudyFlow" },
      { property: "og:description", content: "StudyFlow 학습 플래너 로그인" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (active && data.user) navigate({ to: "/dashboard", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session) navigate({ to: "/dashboard", replace: true });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          // 인증 링크도 로그인 화면으로 돌아오게 해 세션 확인 후 대시보드로 이동시킨다.
          options: { emailRedirectTo: window.location.origin + "/auth" },
        });
        if (error) throw error;

        // 이메일 인증이 꺼진 프로젝트에서는 가입과 동시에 세션이 만들어진다.
        if (data.session) {
          toast.success("회원가입이 완료되었습니다.");
          navigate({ to: "/dashboard", replace: true });
        } else {
          setSent(true);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        // SIGNED_IN 이벤트에서 대시보드로 이동한다.
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : "";
      toast.error(
        msg.includes("invalid login") || msg.includes("invalid credentials")
          ? "이메일 또는 비밀번호가 올바르지 않습니다."
          : msg.includes("not confirmed") || msg.includes("email_not_confirmed")
            ? "이메일 인증을 먼저 완료해 주세요."
            : msg.includes("already registered") || msg.includes("already been registered")
              ? "이미 가입된 이메일입니다. 로그인해 주세요."
              : msg.includes("password") && (msg.includes("6") || msg.includes("short"))
                ? "비밀번호는 6자 이상이어야 합니다."
                : msg.includes("rate limit") || msg.includes("too many requests")
                  ? "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요."
                  : "요청을 처리하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth" },
      });
      if (error) throw error;
    } catch {
      toast.error("Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="card-soft w-full max-w-sm p-7">
        <Link to="/" className="text-lg font-bold text-primary">StudyFlow</Link>
        <p className="mt-1 text-sm text-muted-foreground">나만의 학습 계획을 시작하세요</p>
        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
              <b>{email}</b>로 인증 메일을 보냈어요. 메일의 인증 링크를 누른 뒤 StudyFlow로 돌아오면 로그인됩니다.
            </div>
            <p className="text-xs text-muted-foreground">
              메일이 보이지 않는다면 스팸함도 확인해 주세요.
            </p>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={() => {
                setSent(false);
                setMode("signin");
                setPassword("");
              }}
            >
              로그인 화면으로 돌아가기
            </Button>
          </div>
        ) : (
          <>
            <Tabs
              value={mode}
              onValueChange={(value) => setMode(value as "signin" | "signup")}
              className="mt-6"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="signin">로그인</TabsTrigger>
                <TabsTrigger value="signup">회원가입</TabsTrigger>
              </TabsList>
            </Tabs>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">이메일</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw">비밀번호</Label>
                <Input
                  id="pw"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "처리 중..." : mode === "signin" ? "로그인" : "회원가입"}
              </Button>
            </form>
            <div className="my-4 text-center text-xs text-muted-foreground">또는</div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={google}
              disabled={busy}
            >
              {busy ? "연결 중..." : "Google로 계속하기"}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
