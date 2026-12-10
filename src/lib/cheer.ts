export interface CheerInput {
  todayTotal: number;
  todayDone: number;
  overdue: number;
  overallPct: number;
  goalsMet: number;
  goalsTotal: number;
}

const START = ["오늘도 한 걸음씩 가 봐요.", "첫 항목부터 천천히 시작해 볼까요?", "조금씩 꾸준히 하는 게 가장 큰 힘이에요.", "오늘 할 일, 하나만 먼저 끝내 봐요."];
const PROGRESS = ["좋은 흐름이에요. 이대로 이어가요.", "벌써 절반 가까이 왔어요.", "집중한 시간이 쌓이고 있어요.", "잠깐 쉬었다가 다음 항목도 해 봐요."];
const DONE = ["오늘 계획을 모두 마쳤어요. 수고했어요!", "오늘 할 일 완료! 푹 쉬어도 좋아요.", "끝까지 해낸 오늘, 충분히 잘했어요.", "오늘의 계획 달성. 내일도 이렇게 가 봐요."];
const FREE = ["오늘은 예정된 학습이 없어요. 가볍게 복습해도 좋아요.", "여유 있는 날이에요. 컨디션을 챙겨요."];
const OVERDUE = ["밀린 일정이 있어도 괜찮아요. 재분배로 다시 맞추면 돼요.", "지난 일정은 나눠서 다시 계획하면 충분해요."];

/** Pick a context-aware encouragement; `seed` changes the wording each visit. */
export function cheerMessages(i: CheerInput, seed: number): string[] {
  const pick = (arr: string[]) => arr[Math.abs(seed) % arr.length]!;
  const out: string[] = [];
  if (i.todayTotal === 0) out.push(pick(FREE));
  else if (i.todayDone >= i.todayTotal) out.push(pick(DONE));
  else if (i.todayDone === 0) out.push(pick(START));
  else out.push(`${pick(PROGRESS)} (오늘 ${i.todayDone}/${i.todayTotal})`);
  if (i.overdue > 0) out.push(pick(OVERDUE));
  if (i.goalsTotal > 0) {
    out.push(i.goalsMet === i.goalsTotal
      ? `목표 성적을 모두 달성했어요 (${i.goalsMet}과목). 멋져요!`
      : `목표 성적 달성 ${i.goalsMet}/${i.goalsTotal}과목. 남은 과목도 차근차근 해 봐요.`);
  }
  if (i.overallPct >= 50 && i.overallPct < 100) out.push(`전체 진도 ${i.overallPct}% — 반을 넘었어요.`);
  return out;
}
