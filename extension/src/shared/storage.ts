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

/** 챗봇 근거 메일. 원문을 다시 열 수 있을 만큼만 남긴다. */
export interface ChatSource {
  messageId: string;
  subject: string;
  sender: string;
  conversationId?: string;
}

export interface ChatHistory {
  messages: { role: 'user' | 'assistant'; content: string; sources?: ChatSource[] }[];
  /** 마지막 답변이 참고한 범위 안내 */
  scope: string;
}

/** 챗봇 대화 기록. 페이지를 새로고침해도 이어지고, 사용자가 새 대화를 누르면 지운다. */
export const chatHistoryStore = storage.defineItem<ChatHistory>('local:chatHistory', {
  fallback: { messages: [], scope: '' },
});
