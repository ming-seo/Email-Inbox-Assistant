// 분석 결과에서 "기한"을 뽑아내고 사람이 읽을 형태로 바꾼다.
// 할 일 보드와 같은 기준을 쓴다: 완료했거나 기한이 지난 할 일은 끝난 일로 본다.
import type { ActionItem, EmailAnalysis } from '@/shared/types';

/** 아직 남은 할 일: 완료하지 않았고 기한이 지나지 않은 것 (기한 없음 포함) */
export function pendingItems(analysis: EmailAnalysis, now = new Date()): ActionItem[] {
  return analysis.actionItems.filter((item) => {
    if (item.status === 'done') return false;
    if (item.due === null) return true;
    const t = new Date(item.due).getTime();
    return Number.isNaN(t) || t >= now.getTime();
  });
}

/**
 * 아직 손대지 않은 선택 사항("(선택) ..."). 할 일 보드의 '선택 사항' 탭에만 보이고
 * 우선순위 편지함에는 넣지 않는다. 진행 중으로 옮기면 일반 할 일로 본다.
 */
export function isOptionalItem(item: ActionItem): boolean {
  return item.status === 'not_started' && /^\(선택\)/.test(item.task);
}

/** 남은 할 일 중 선택 사항이 아닌 것 */
export function requiredPendingItems(analysis: EmailAnalysis, now = new Date()): ActionItem[] {
  return pendingItems(analysis, now).filter((item) => !isOptionalItem(item));
}

/** 남은 할 일(선택 사항 제외) 중 가장 이른 마감. 없으면 null */
export function getDeadline(analysis: EmailAnalysis, now = new Date()): Date | null {
  const dues = requiredPendingItems(analysis, now)
    .map((item) => item.due)
    .filter((due): due is string => due !== null)
    .map((due) => new Date(due))
    .filter((d) => !Number.isNaN(d.getTime()));
  if (dues.length === 0) return null;
  return new Date(Math.min(...dues.map((d) => d.getTime())));
}

/** 자정 기준으로 오늘로부터 며칠 뒤인지 (오늘 0, 내일 1, 어제 -1) */
export function daysUntil(deadline: Date, now = new Date()): number {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(deadline) - startOf(now)) / 86_400_000);
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "기한 12/5(금) · 내일" 형태의 라벨. 기한이 없으면 "기한 없음" */
export function formatDeadline(deadline: Date | null, now = new Date()): string {
  if (!deadline) return '기한 없음';
  const date = `${deadline.getMonth() + 1}/${deadline.getDate()}(${WEEKDAYS[deadline.getDay()]})`;
  const days = daysUntil(deadline, now);
  if (days < 0) return `기한 ${date} · 지남`;
  if (days === 0) return `기한 ${date} · 오늘`;
  if (days === 1) return `기한 ${date} · 내일`;
  return `기한 ${date} · D-${days}`;
}

/**
 * 할 일이 있었지만 모두 끝난 메일인지 (완료했거나 기한이 지남).
 * 분석 결과는 캐시되므로 분석 당시엔 남아 있던 기한도 시간이 지나면 넘어간다. 그래서 보여줄 때마다 다시 확인한다.
 */
export function isExpired(analysis: EmailAnalysis, now = new Date()): boolean {
  return analysis.actionItems.length > 0 && pendingItems(analysis, now).length === 0;
}

/** 우선순위 편지함에 들어가는 메일: 선택 사항이 아닌 남은 할 일이 있거나, 할 일 없이 '높음'인 것 */
export function isInPriorityInbox(analysis: EmailAnalysis, now = new Date()): boolean {
  if (analysis.actionItems.length > 0) return requiredPendingItems(analysis, now).length > 0;
  return analysis.priority.level === 'high';
}

/** 오늘·내일 기한이면 긴급으로 본다 */
export function isUrgent(deadline: Date | null, now = new Date()): boolean {
  return deadline !== null && daysUntil(deadline, now) <= 1;
}

/** 기한 빠른 순. 기한 없는 메일은 항상 뒤로 */
export function byDeadline(a: EmailAnalysis, b: EmailAnalysis): number {
  const da = getDeadline(a);
  const db = getDeadline(b);
  if (da && db) return da.getTime() - db.getTime();
  if (da) return -1;
  if (db) return 1;
  return 0;
}
