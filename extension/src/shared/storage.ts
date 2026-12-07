import { storage } from '#imports';
import type { ActionItemStatus, EmailAnalysis } from './types';

/** actionItem.id → 사용자가 바꾼 상태 */
export const actionItemStatusStore = storage.defineItem<Record<string, ActionItemStatus>>('local:actionItemStatus', {
  fallback: {},
});

/** 사용자가 할 일 보드에서 지운(해당 없음) AI 할 일 id. 분석 결과는 그대로 두고 보여줄 때만 뺀다. */
export const dismissedActionItemsStore = storage.defineItem<string[]>('local:dismissedActionItems', {
  fallback: [],
});

/** 사용자가 조정한 Priority Inbox 처리 순서 (messageId 배열) */
export const priorityOrderStore = storage.defineItem<string[]>('local:priorityOrder', {
  fallback: [],
});

/** messageId → 분석 결과 캐시 */
export const analysisCacheStore = storage.defineItem<Record<string, EmailAnalysis>>('local:analysisCache', {
  fallback: {},
});

/** AI 분석이 실패하면 이 시각(ms)까지는 규칙 분석만 쓴다. 실패한 요청을 계속 반복하지 않기 위함. */
export const aiBackoffUntilStore = storage.defineItem<number>('local:aiBackoffUntil', {
  fallback: 0,
});
