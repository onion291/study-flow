import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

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
    supabase.auth.getUser().then(({ data, error }) => {
      if (active && !error && data.user) navigate({ to: "/dashboard", replace: true });
    }).catch((error) => console.error("Auth session check failed:", error));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session) navigate({ to: "/dashboard", replace: true });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin + "/auth" },
        });
        if (error) throw error;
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
      }
    } catch (err) {
      console.error("Authentication failed:", err);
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
                  : err instanceof Error ? err.message : "로그인 요청에 실패했습니다.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth" },
      });
      if (error) throw error;
      if (data.url) window.location.assign(data.url);
      else throw new Error("Google 인증 주소를 받지 못했습니다.");
    } catch (err) {
      console.error("Google sign-in failed:", err);
      toast.error(err instanceof Error ? err.message : "Google 로그인에 실패했습니다.");
      setBusy(false);
    }
  }

  const tabClass = (active: boolean) =>
    "min-h-11 flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors " +
    (active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900");

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <section className="card-soft w-full max-w-sm p-7">
        <Link to="/" className="text-lg font-bold text-primary">StudyFlow</Link>
        <p className="mt-1 text-sm text-muted-foreground">나만의 학습 계획을 시작하세요</p>
        {sent ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl bg-secondary p-4 text-sm text-secondary-foreground">
              <b>{email}</b>로 인증 메일을 보냈어요. 메일의 인증 링크를 누른 뒤 StudyFlow로 돌아오면 로그인됩니다.
            </div>
            <p className="text-xs text-muted-foreground">메일이 보이지 않는다면 스팸함도 확인해 주세요.</p>
            <button type="button" className="h-11 w-full rounded-md border border-input bg-card px-4 text-sm font-medium" onClick={() => { setSent(false); setMode("signin"); setPassword(""); }}>
              로그인 화면으로 돌아가기
            </button>
          </div>
        ) : (
          <>
            <div role="tablist" aria-label="로그인 방식" className="mt-6 grid h-11 grid-cols-2 rounded-lg bg-muted p-1">
              <button type="button" role="tab" aria-selected={mode === "signin"} className={tabClass(mode === "signin")} onClick={() => setMode("signin")}>로그인</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={tabClass(mode === "signup")} onClick={() => setMode("signup")}>회원가입</button>
            </div>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="block text-sm font-medium">이메일</label>
                <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="pw" className="block text-sm font-medium">비밀번호</label>
                <input id="pw" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <button type="submit" disabled={busy} className="h-11 w-full rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow transition-opacity disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? "처리 중..." : mode === "signin" ? "로그인" : "회원가입"}
              </button>
            </form>
            <div className="my-4 text-center text-xs text-muted-foreground">또는</div>
            <button type="button" disabled={busy} onClick={google} className="h-11 w-full rounded-md border border-input bg-card px-4 text-sm font-semibold shadow-sm transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "연결 중..." : "Google로 계속하기"}
            </button>
          </>
        )}
      </section>
    </main>
  );
}
