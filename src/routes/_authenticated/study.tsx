import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Bot, MessageCircle, Save, Send, UserRound } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NumberInput } from "@/components/NumberInput";
import { supabase } from "@/integrations/supabase/client";
import { askTutor } from "@/lib/tutor.functions";
import { keys, useSubjects } from "@/lib/data";
import { parseScore, scoreGap, scoreError } from "@/lib/numbers";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/study")({
  head: () => ({ meta: [{ title: "과목별 공부 · StudyFlow" }, { name: "description", content: "과목별 학습 정보와 AI 튜터 대화" }] }),
  component: StudyPage,
});

type ChatMessage = Tables<"chat_messages">;

function StudyPage() {
  const qc = useQueryClient();
  const { data: subjects = [], isLoading } = useSubjects();
  const [subjectId, setSubjectId] = useState("");
  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const activeId = subject?.id ?? "";
  const [current, setCurrent] = useState("");
  const [target, setTarget] = useState("");
  const [book, setBook] = useState("");
  const [range, setRange] = useState("");
  const [content, setContent] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!subject) return;
    setSubjectId(subject.id);
    setCurrent(subject.current_score == null ? "" : String(subject.current_score));
    setTarget(subject.target_score == null ? "" : String(subject.target_score));
    setBook(subject.textbook_name ?? "");
    setRange(subject.study_range ?? "");
    setContent(subject.study_content ?? "");
  }, [subject?.id, subject?.current_score, subject?.target_score, subject?.textbook_name, subject?.study_range, subject?.study_content]);

  const { data: messages = [], isLoading: chatLoading } = useQuery({
    queryKey: ["chat_messages", activeId],
    enabled: Boolean(activeId),
    queryFn: async () => {
      const { data, error } = await supabase.from("chat_messages").select("*").eq("subject_id", activeId).order("created_at", { ascending: true }).limit(200);
      if (error) throw error;
      return data as ChatMessage[];
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  async function saveSubject(e: FormEvent) {
    e.preventDefault();
    if (!subject) return;
    const currentErr = current.trim() ? scoreError(current) : null;
    const targetErr = target.trim() ? scoreError(target) : null;
    if (currentErr || targetErr) {
      toast.error(currentErr ?? targetErr ?? "점수를 확인해 주세요.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("subjects").update({
      current_score: current.trim() ? parseScore(current) : null,
      target_score: target.trim() ? parseScore(target) : null,
      textbook_name: book.trim() || null,
      study_range: range.trim() || null,
      study_content: content.trim() || null,
    }).eq("id", subject.id);
    setSaving(false);
    if (error) { toast.error("학습 정보를 저장하지 못했습니다."); return; }
    toast.success("학습 정보가 저장됐습니다.");
    await qc.invalidateQueries({ queryKey: keys.subjects });
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    const text = message.trim();
    if (!text || !subject || sending) return;
    setMessage("");
    setSending(true);
    try {
      await askTutor({ data: { subjectId: subject.id, message: text } });
      await qc.invalidateQueries({ queryKey: ["chat_messages", subject.id] });
    } catch (error) {
      setMessage(text);
      toast.error(error instanceof Error ? error.message : "메시지를 보내지 못했습니다.");
    } finally {
      setSending(false);
    }
  }

  if (isLoading) return <div className="py-12 text-center text-sm text-muted-foreground">과목을 불러오는 중입니다.</div>;
  if (subjects.length === 0) return (
    <section className="card-soft mx-auto max-w-xl p-8 text-center">
      <BookOpen className="mx-auto h-10 w-10 text-accent" />
      <h1 className="mt-3 text-xl font-bold">먼저 과목을 추가해 주세요</h1>
      <p className="mt-2 text-sm text-muted-foreground">요일 설정에서 국어, 수학, 영어처럼 공부할 과목을 등록하면 과목별 학습 정보와 AI 튜터를 이용할 수 있어요.</p>
      <Button className="mt-4" asChild><a href="/weekly">요일 설정으로 이동</a></Button>
    </section>
  );

  const gap = scoreGap(current.trim() ? parseScore(current) : null, target.trim() ? parseScore(target) : null);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">과목별 공부</h1>
        <p className="mt-1 text-sm text-muted-foreground">과목마다 학습 정보를 저장하고, 해당 과목의 AI 튜터와 이어서 대화할 수 있어요.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {subjects.map((s) => (
          <button key={s.id} onClick={() => setSubjectId(s.id)} className={`rounded-full border px-4 py-2 text-sm transition-colors ${s.id === activeId ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-secondary"}`}>
            {s.name}
          </button>
        ))}
      </div>

      {subject && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="card-soft p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">{subject.name} 학습 정보</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">입력한 내용은 계정에 저장되어 다음에 접속해도 유지됩니다.</p>
            <form onSubmit={saveSubject} className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">현재 성적</span>
                  <NumberInput decimal value={current} onValueChange={setCurrent} placeholder="예: 75" aria-label="현재 성적" />
                </label>
                <label className="space-y-1.5 text-sm">
                  <span className="font-medium">목표 성적</span>
                  <NumberInput decimal value={target} onValueChange={setTarget} placeholder="예: 90" aria-label="목표 성적" />
                </label>
              </div>
              <p className="rounded-lg bg-secondary/70 px-3 py-2 text-sm">
                {gap === null ? "현재 성적과 목표 성적을 입력하면 차이를 보여 드려요." : gap > 0 ? `목표까지 ${gap}점 남았어요.` : gap === 0 ? "목표 성적에 도달했어요!" : `목표보다 ${Math.abs(gap)}점 높아요.`}
                <span className="ml-1 text-xs text-muted-foreground">(0~100점)</span>
              </p>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">교재 이름</span>
                <Input value={book} onChange={(e) => setBook(e.target.value)} placeholder="예: 수학의 정석" />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">학습 범위</span>
                <Input value={range} onChange={(e) => setRange(e.target.value)} placeholder="예: 2단원 함수부터 3단원까지" />
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">공부할 내용 / 어려운 부분</span>
                <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder="이번에 공부할 내용이나 특히 어려운 개념을 적어 주세요." />
              </label>
              <Button type="submit" disabled={saving} className="w-full"><Save className="mr-1 h-4 w-4" />{saving ? "저장 중..." : "학습 정보 저장"}</Button>
            </form>
          </section>

          <section className="card-soft flex min-h-[620px] flex-col overflow-hidden">
            <div className="border-b p-5">
              <div className="flex items-center gap-2"><Bot className="h-5 w-5 text-primary" /><h2 className="text-lg font-semibold">{subject.name} AI 튜터</h2></div>
              <p className="mt-1 text-sm text-muted-foreground">이 과목의 대화는 한 곳에 계속 이어서 저장됩니다. 문제를 보내면 정답보다 힌트부터 안내해요.</p>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {chatLoading && <p className="text-center text-sm text-muted-foreground">대화 기록을 불러오는 중입니다.</p>}
              {!chatLoading && messages.length === 0 && (
                <div className="mx-auto max-w-sm py-12 text-center">
                  <MessageCircle className="mx-auto h-9 w-9 text-accent" />
                  <p className="mt-3 font-medium">무엇이든 질문해 보세요</p>
                  <p className="mt-1 text-sm text-muted-foreground">개념 설명을 요청하거나, 풀고 있는 문제와 시도한 풀이를 보내면 단계별로 도와드려요.</p>
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  {m.role !== "user" && <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Bot className="h-4 w-4" /></span>}
                  <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-6 ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                    {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <div className="prose prose-sm max-w-none break-words dark:prose-invert"><ReactMarkdown>{m.content}</ReactMarkdown></div>}
                  </div>
                  {m.role === "user" && <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-secondary"><UserRound className="h-4 w-4" /></span>}
                </div>
              ))}
              {sending && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Bot className="h-4 w-4" />답변을 생각하고 있어요...</div>}
              <div ref={bottomRef} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); void sendMessage(); }} className="border-t p-3 sm:p-4">
              <div className="flex items-end gap-2">
                <Textarea value={message} onChange={(e) => setMessage(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} rows={2} className="min-h-[48px] resize-none" placeholder={`${subject.name}에 대해 질문해 보세요. (Enter 전송, Shift+Enter 줄바꿈)`} disabled={sending} />
                <Button type="submit" size="icon" className="h-12 w-12 shrink-0" disabled={sending || !message.trim()} aria-label="메시지 전송"><Send className="h-4 w-4" /></Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
