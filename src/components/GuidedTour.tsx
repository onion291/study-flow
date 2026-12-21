import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { HelpCircle, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const steps = [
  { path: "/weekly", target: "subjects", title: "1. 과목 추가", body: "먼저 공부할 과목을 등록해 주세요. 과목 이름을 입력하고 ‘추가’를 누르면 목록에 저장됩니다." },
  { path: "/weekly", target: "weekdays", title: "2. 요일별 과목 설정", body: "각 요일에서 공부하는 날을 켜고, 그날 공부할 과목을 선택하세요. 선택한 요일에 맞춰 학습량이 배분됩니다." },
  { path: "/textbooks/new", target: "textbook-form", title: "3. 교재와 학습 범위 입력", body: "교재 이름과 과목을 고르고 페이지·문제 수·DAY 중 분량 유형을 선택하세요. 시작 범위와 끝 범위, 이미 완료한 분량, 시작일과 목표 완료일도 입력합니다." },
  { path: "/textbooks/new", target: "textbook-form", title: "4. 자동 계획 확인 및 저장", body: "입력을 마친 뒤 ‘학습 계획 미리보기’를 누르세요. 아래에 생성된 계획을 확인하고 ‘이 계획으로 저장하기’를 누르면 교재와 일정이 등록됩니다." },
  { path: "/dashboard", target: "today-study", title: "5. 매일 학습 관리", body: "대시보드에서 오늘 할 공부와 진행 상황을 확인하세요. 달력에서는 날짜별 계획을 살펴보고, 교재 상세 화면에서는 진행률과 일정을 관리할 수 있습니다." },
];

export function GuidedTour() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const current = steps[step];

  const locate = useCallback(() => {
    if (!open) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${current.target}"]`);
    if (!el) { setRect(null); return; }
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    requestAnimationFrame(() => setRect(el.getBoundingClientRect()));
  }, [open, current.target]);

  useEffect(() => {
    if (!open) return;
    if (location.pathname !== current.path) {
      navigate({ to: current.path });
      return;
    }
    const id = window.setTimeout(locate, 180);
    return () => window.clearTimeout(id);
  }, [open, step, location.pathname, current.path, navigate, locate]);

  useEffect(() => {
    if (open) {
      const onResize = () => locate();
      window.addEventListener("resize", onResize);
      window.addEventListener("scroll", onResize, true);
      return () => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onResize, true);
      };
    }
  }, [open, locate]);

  function start() {
    setStep(0);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    try { localStorage.setItem("studyflow-tour-seen", "1"); } catch {}
  }

  useEffect(() => {
    try {
      if (!localStorage.getItem("studyflow-tour-seen")) setOpen(true);
    } catch {}
  }, []);

  return (
    <>
      <Button variant="ghost" size="sm" onClick={start} className="gap-1.5">
        <HelpCircle className="h-4 w-4" /> <span className="hidden sm:inline">사용법 보기</span>
      </Button>
      {open && (
        <div className="fixed inset-0 z-[80]" aria-modal="true" role="dialog" aria-label="StudyFlow 사용 가이드">
          <div className="absolute inset-0 bg-slate-950/55" onClick={close} />
          {rect && (
            <div
              className="pointer-events-none fixed rounded-xl border-[3px] border-primary shadow-[0_0_0_9999px_rgba(2,6,23,0.56)] transition-all duration-200"
              style={{ left: rect.left - 5, top: rect.top - 5, width: rect.width + 10, height: rect.height + 10 }}
            />
          )}
          <div className="absolute inset-x-3 bottom-4 mx-auto max-w-lg rounded-2xl border bg-card p-5 shadow-2xl sm:bottom-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-primary">STUDYFLOW GUIDE · {step + 1} / {steps.length}</p>
                <h2 className="mt-1 text-lg font-bold">{current.title}</h2>
              </div>
              <Button variant="ghost" size="icon" onClick={close} aria-label="가이드 닫기"><X className="h-4 w-4" /></Button>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{current.body}</p>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <Button variant="ghost" size="sm" onClick={close}>건너뛰기</Button>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={step === 0} onClick={() => setStep((s) => Math.max(0, s - 1))}><ChevronLeft className="h-4 w-4" /> 이전</Button>
                {step === steps.length - 1 ? (
                  <Button size="sm" onClick={close}>완료</Button>
                ) : (
                  <Button size="sm" onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}>다음 <ChevronRight className="h-4 w-4" /></Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
