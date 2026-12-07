// 같은 공지가 여러 번 온 메일(재발송·리마인드·회신·다른 부서의 재전달)의 할 일을 하나로 합친다.
// 분석 결과는 메일마다 저장해 두고, 보여줄 때만 합친다. 메일을 지우거나 다시 분석해도 저장된 결과는 그대로다.
import type { ActionItem, ActionItemStatus, EmailAnalysis } from '@/shared/types';

const MERGED_REASON = '같은 내용의 최근 메일로 합침';

/** 제목 앞의 회신·전달 표시와 리마인드·재안내 꼬리표를 떼어 같은 공지끼리 묶는다. */
export function threadKey(subject: string): string {
  return subject
    .replace(/^\s*(?:(?:re|fw|fwd|회신|전달|답장)\s*:\s*)+/i, '')
    .replace(/[[(<]\s*(?:리마인드|재안내|재공지|재발송|추가|정정|수정|remind(?:er)?)\s*[\])>]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** 띄어쓰기·괄호·문장부호 차이는 같은 할 일로 본다. */
function taskKey(task: string): string {
  return task.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
}

const STATUS_RANK: Record<ActionItemStatus, number> = { not_started: 0, in_progress: 1, done: 2 };

/** 버리는 쪽에서 이미 진행했거나 끝낸 상태면 남기는 쪽에 옮긴다. */
function keepFurtherStatus(kept: ActionItem, dropped: ActionItem): ActionItem {
  return STATUS_RANK[dropped.status] > STATUS_RANK[kept.status] ? { ...kept, status: dropped.status } : kept;
}

function time(a: EmailAnalysis): number {
  const t = new Date(a.receivedAt).getTime();
  return Number.isNaN(t) ? 0 : t;
}

/**
 * 1. 제목이 같은(회신·리마인드 표시 제외) 메일들은 가장 최근 메일 하나에 할 일을 모은다.
 * 2. 보낸 사람·할 일·기한이 모두 같은 할 일은 가장 최근 것만 남긴다.
 * 할 일을 모두 넘겨준 메일은 우선순위를 '낮음'으로 내린다(우선순위 편지함에서 빠짐).
 */
export function mergeDuplicates(analyses: EmailAnalysis[]): EmailAnalysis[] {
  const newestFirst = [...analyses].sort((a, b) => time(b) - time(a));
  const items = new Map(newestFirst.map((a) => [a.messageId, a.actionItems]));

  // 1. 같은 제목끼리
  const groups = new Map<string, EmailAnalysis[]>();
  for (const a of newestFirst) {
    const key = threadKey(a.subject);
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.push(a);
    else groups.set(key, [a]);
  }
  for (const group of groups.values()) {
    const rep = group.find((a) => items.get(a.messageId)!.length > 0);
    if (!rep || group.length < 2) continue;
    const merged = [...items.get(rep.messageId)!];
    for (const other of group) {
      if (other === rep) continue;
      for (const item of items.get(other.messageId)!) {
        const i = merged.findIndex((m) => taskKey(m.task) === taskKey(item.task));
        if (i >= 0) merged[i] = keepFurtherStatus(merged[i]!, item);
        else merged.push(item);
      }
      items.set(other.messageId, []);
    }
    items.set(rep.messageId, merged);
  }

  // 2. 제목은 달라도 같은 사람이 보낸 같은 할 일
  const seen = new Map<string, { messageId: string; index: number }>();
  for (const a of newestFirst) {
    const kept: ActionItem[] = [];
    for (const item of items.get(a.messageId)!) {
      const key = `${a.sender}\u0000${taskKey(item.task)}\u0000${item.due ?? ''}`;
      const first = seen.get(key);
      if (first) {
        // 같은 메일 안의 중복이면 아직 저장 전인 kept를 고친다.
        const list = first.messageId === a.messageId ? kept : items.get(first.messageId)!;
        list[first.index] = keepFurtherStatus(list[first.index]!, item);
        continue;
      }
      seen.set(key, { messageId: a.messageId, index: kept.length });
      kept.push(item);
    }
    items.set(a.messageId, kept);
  }

  return analyses.map((a) => {
    const actionItems = items.get(a.messageId)!;
    const gaveAway = a.actionItems.length > 0 && actionItems.length === 0;
    return gaveAway ? { ...a, actionItems, priority: { level: 'low', reason: MERGED_REASON } } : { ...a, actionItems };
  });
}
