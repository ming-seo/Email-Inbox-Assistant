import { storage } from '#imports';
import type { ActionItemStatus, EmailAnalysis } from './types';

/** actionItem.id → 사용자가 바꾼 상태 */
export const actionItemStatusStore = storage.defineItem<Record<string, ActionItemStatus>>('local:actionItemStatus', {
  fallback: {},
});

/** 사용자가 조정한 Priority Inbox 처리 순서 (messageId 배열) */
export const priorityOrderStore = storage.defineItem<string[]>('local:priorityOrder', {
  fallback: [],
});

/** messageId → 분석 결과 캐시 */
export const analysisCacheStore = storage.defineItem<Record<string, EmailAnalysis>>('local:analysisCache', {
  fallback: {},
});
