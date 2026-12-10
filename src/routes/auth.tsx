import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({
    mode: search.mode === "signup" ? "signup" as const : "signin" as const,
  }),
  head: () => ({
    meta: [
      { title: "로그인 · StudyFlow" },
      { name: "description", content: "StudyFlow 로그인 및 회원가입" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup";

function AuthPage() {
  const navigate = useNavigate();
  const { mode } = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Session restore failed:", error.message);
      if (active && data.session) window.location.replace("/dashboard");
    }).catch((error) => console.error("Session restore failed:", error));

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) {
        window.location.replace("/dashboard");
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [navigate]);

  function showError(error: unknown) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    console.error("Authentication error:", error);

    if (message.includes("invalid login") || message.includes("invalid credentials")) {
      toast.error("이메일 또는 비밀번호가 올바르지 않습니다.");
    } else if (message.includes("not confirmed") || message.includes("email_not_confirmed")) {
      toast.error("이메일 인증을 먼저 완료해 주세요.");
    } else if (message.includes("already registered") || message.includes("already been registered")) {
      toast.error("이미 가입된 이메일입니다. 로그인해 주세요.");
    } else if (message.includes("rate limit") || message.includes("too many requests")) {
      toast.error("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
    } else if (message.includes("redirect") || message.includes("url")) {
      toast.error("인증 주소 설정을 확인해야 합니다.");
    } else {
      toast.error(error instanceof Error ? error.message : "인증에 실패했습니다. 다시 시도해 주세요.");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || password.length < 6) {
      toast.error("이메일과 6자 이상의 비밀번호를 입력해 주세요.");
      return;
    }

    setBusy(true);
    setNeedsConfirmation(false);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: { emailRedirectTo: new URL("/auth", window.location.origin).toString() },
        });
        if (error) throw error;

        if (data.session) {
          toast.success("회원가입이 완료되었습니다.");
          window.location.replace("/dashboard");
        } else {
          setNeedsConfirmation(true);
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
        if (!data.session) throw new Error("로그인 세션을 확인하지 못했습니다.");
        const { data: verified, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!verified.session?.user) throw new Error("로그인 세션이 저장되지 않았습니다. 다시 시도해 주세요.");
        window.location.replace("/dashboard");
      }
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (busy) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: new URL("/auth", window.location.origin).toString(),
          skipBrowserRedirect: true,
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error("Google 인증 주소를 받지 못했습니다.");
      window.location.href = data.url;
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (busy || !email.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: { emailRedirectTo: new URL("/auth", window.location.origin).toString() },
      });
      if (error) throw error;
      toast.success("인증 메일을 다시 보냈습니다. 받은편지함과 스팸함을 확인해 주세요.");
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  }

  const tabClass = (active: boolean) =>
    "min-h-11 flex-1 rounded-md px-3 py-2 text-sm font-semibold transition-colors " +
    (active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground");

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <section className="card-soft w-full max-w-sm p-7">
        <Link to="/" className="text-lg font-bold text-primary">StudyFlow</Link>
        <p className="mt-1 text-sm text-muted-foreground">나만의 학습 계획을 시작하세요.</p>

        <div role="tablist" aria-label="로그인 방식" className="mt-6 grid h-12 grid-cols-2 rounded-lg bg-muted p-1">
          <a href="/auth?mode=signin" role="tab" aria-selected={mode === "signin"} className={tabClass(mode === "signin")}>로그인</a>
          <a href="/auth?mode=signup" role="tab" aria-selected={mode === "signup"} className={tabClass(mode === "signup")}>회원가입</a>
        </div>

        {needsConfirmation ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl bg-secondary p-4 text-sm leading-6">
              <b>{email}</b> 주소로 인증 메일을 보냈습니다. 메일의 인증 링크를 누른 뒤 이 사이트로 돌아와 주세요.
            </div>
            <button type="button" disabled={busy} onClick={resendConfirmation} className="h-11 w-full rounded-md border border-input bg-card px-4 text-sm font-semibold disabled:opacity-50">
              {busy ? "전송 중..." : "인증 메일 다시 보내기"}
            </button>
            <a href="/auth?mode=signin" className="flex h-11 w-full items-center justify-center rounded-md px-4 text-sm text-muted-foreground hover:bg-secondary">
              로그인 화면으로 돌아가기
            </a>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-sm font-medium">이메일</label>
                <input id="auth-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="이메일 주소" className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-sm font-medium">비밀번호</label>
                <input id="auth-password" name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="6자 이상 입력" className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
              </div>
              <button type="submit" disabled={busy} className="h-11 w-full rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground shadow transition-opacity disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? "처리 중..." : mode === "signin" ? "로그인" : "회원가입"}
              </button>
            </form>

            <div className="my-4 text-center text-xs text-muted-foreground">또는</div>
            <button type="button" disabled={busy} onClick={signInWithGoogle} className="h-11 w-full rounded-md border border-input bg-card px-4 text-sm font-semibold shadow-sm transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "연결 중..." : "Google 계정으로 계속하기"}
            </button>
          </>
        )}
      </section>
    </main>
  );
}
