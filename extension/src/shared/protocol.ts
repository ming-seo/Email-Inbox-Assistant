import type { ActionItemStatus, EmailAnalysis, VisibleEmail } from './types';

/** 콘텐츠 스크립트·사이드 패널 → 서비스 워커 메시지 목록. 새 메시지는 여기에 추가한다. */
export interface Protocol {
  'chat:connection': { req: Record<string, never>; res: { configured: boolean } };
  'chat:openSettings': { req: Record<string, never>; res: null };
  'chat:ask': { req: { messages: { role: 'user' | 'assistant'; content: string }[]; timezone: string; emails: VisibleEmail[]; keyword?: string }; res: { answer: string; sources: EmailAnalysis[]; total: number; included: number; scope?: string } };
  'analyses:getAll': { req: Record<string, never>; res: EmailAnalysis[] };
  'analyses:getForEmails': { req: { emails: VisibleEmail[]; keyword?: string }; res: EmailAnalysis[] };
  /** 받은 편지함 최근 메일 목록을 분석하고, 목록에서 사라진 메일·오래된 결과를 정리한다. */
  'analyses:syncInbox': { req: { emails: VisibleEmail[] }; res: EmailAnalysis[] };
  /** 사용자가 연 메일의 본문 전체로 그 메일을 다시 분석한다. 본문은 저장하지 않는다. */
  'analyses:refineWithBody': { req: { conversationId?: string; subject: string; body: string }; res: EmailAnalysis | null };
  'actionItem:setStatus': { req: { id: string; status: ActionItemStatus }; res: null };
  /** AI가 만든 할 일을 목록에서 지운다(해당 없음). */
  'actionItem:dismiss': { req: { id: string }; res: null };
}

export type MessageType = keyof Protocol;

export type RequestOf<T extends MessageType> = { type: T } & Protocol[T]['req'];

export type ResponseOf<T extends MessageType> = Protocol[T]['res'];

export type Envelope<T> = { ok: true; data: T } | { ok: false; error: string };

export type Handlers = {
  [T in MessageType]: (req: RequestOf<T>) => Promise<ResponseOf<T>>;
};
