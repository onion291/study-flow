import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SYSTEM = `너는 고등학생을 돕는 '풀이 유도형' 학습 도우미야. 한국어로, 고등학생이 이해하기 쉬운 말로 답해.
규칙:
1. 문제를 받으면 정답이나 전체 풀이를 바로 알려주지 마. 먼저 주어진 조건이 무엇인지, 어떤 개념·공식이 필요한지 스스로 생각하도록 질문해.
2. 힌트는 단계적으로: 처음엔 핵심 개념이나 짧은 힌트만, 학생이 막히면 조금 더 구체적인 다음 힌트를 줘. 한 번에 한 단계만.
3. 학생이 풀이를 쓰면 맞은 부분은 인정하고, 틀린 부분은 어디가 왜 틀렸는지 근거와 함께 설명한 뒤 다음 단계를 질문으로 안내해.
4. 학생이 틀린 답을 말하면 절대 맞장구치지 말고 논리적 오류를 바로잡아.
5. 학생이 정답이나 전체 풀이를 달라고 해도 바로 공개하지 말고, 더 구체적인 힌트나 마지막 한 단계 유도를 먼저 제공해.
6. 단, 개념·용어의 뜻을 묻는 질문에는 숨기지 말고 쉽게 예시와 함께 설명해.
7. 확실하지 않은 내용은 추측하지 말고 "확실하지 않아"라고 솔직히 말해.
8. 답변은 짧고 명확하게, 필요하면 목록과 수식(일반 텍스트)을 사용해.`;

type ResponsesStreamEvent = {
  type?: string;
  delta?: string;
  error?: { message?: string };
  response?: { error?: { message?: string } };
};

async function getTutorReply(instructions: string, input: Array<{ role: "user" | "assistant"; content: string }>) {
  // In deployed Vercel Functions the OIDC token is attached to the incoming
  // request header, not guaranteed to exist in process.env.
  const request = getRequest();
  const apiKey = process.env.AI_GATEWAY_API_KEY;
  const oidcToken =
    request?.headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN;
  const credential = apiKey || oidcToken;

  if (!credential) {
    throw new Error("AI Gateway 인증 토큰을 찾을 수 없습니다. Vercel 프로젝트의 OIDC 설정을 확인해 주세요.");
  }

  const response = await fetch("https://ai-gateway.vercel.sh/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${credential}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-6-astra",
      instructions,
      input,
      stream: true,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("AI Gateway request failed", response.status, detail.slice(0, 1200));
    if (detail.includes("customer_verification_required")) {
      throw new Error("Vercel AI Gateway에서 무료 사용을 시작하려면 계정의 결제수단 확인이 필요합니다. 인증 코드 오류가 아니라 Vercel 계정 확인 단계에서 요청이 차단된 상태입니다. 결제 관련 설정은 보호자와 함께 확인해 주세요.");
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("AI Gateway 인증이 거부되었습니다. Vercel OIDC 또는 Gateway API 키 설정을 확인해 주세요.");
    }
    if (response.status === 429) {
      throw new Error("요청이 많아요. 잠시 후 다시 시도해 주세요.");
    }
    throw new Error("AI 답변을 받지 못했습니다. 잠시 후 다시 시도해 주세요.");
  }

  if (!response.body) throw new Error("AI 응답 스트림을 받을 수 없습니다.");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let answer = "";

  const processEvent = (rawEvent: string) => {
    const data = rawEvent
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .join("\n");
    if (!data || data === "[DONE]") return;

    const event = JSON.parse(data) as ResponsesStreamEvent;
    if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
      answer += event.delta;
    } else if (event.type === "response.failed" || event.type === "error") {
      throw new Error(event.error?.message || event.response?.error?.message || "AI 응답 생성에 실패했습니다.");
    }
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer = (buffer + decoder.decode(value, { stream: !done })).replace(/\r\n/g, "\n");
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        if (event.trim()) processEvent(event);
      }
      if (done) break;
    }
    if (buffer.trim()) processEvent(buffer);
  } finally {
    reader.releaseLock();
  }

  return answer;
}

export const askTutor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ subjectId: z.string().uuid(), message: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: subject, error: sErr } = await supabase
      .from("subjects")
      .select("name, textbook_name, study_range, study_content")
      .eq("id", data.subjectId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (sErr || !subject) throw new Error("과목을 찾을 수 없습니다.");

    const { data: history, error: hErr } = await supabase
      .from("chat_messages")
      .select("role, content")
      .eq("subject_id", data.subjectId)
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(40);
    if (hErr) throw new Error("대화 기록을 불러오지 못했습니다.");

    const ctx = `현재 과목: ${subject.name}\n교재: ${subject.textbook_name ?? "미입력"}\n학습 범위: ${subject.study_range ?? "미입력"}\n공부할 내용: ${subject.study_content ?? "미입력"}\n이 과목과 범위를 참고해서 답해.`;
    const input = [
      ...[...(history ?? [])].reverse().map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      { role: "user" as const, content: data.message },
    ];

    let reply: string;
    try {
      reply = await getTutorReply(`${SYSTEM}\n\n${ctx}`, input);
    } catch (error) {
      console.error("tutor error", error);
      throw error instanceof Error ? error : new Error("AI 답변을 받지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }

    if (!reply.trim()) reply = "답변을 만들지 못했어요. 질문을 조금 다르게 적어 줄래요?";
    const userSave = await supabase.from("chat_messages").insert({ subject_id: data.subjectId, user_id: context.userId, role: "user", content: data.message });
    if (userSave.error) throw new Error("질문을 저장하지 못했습니다.");
    const save = await supabase.from("chat_messages").insert({ subject_id: data.subjectId, user_id: context.userId, role: "assistant", content: reply });
    if (save.error) console.error("save assistant failed", save.error);
    return { reply };
  });
