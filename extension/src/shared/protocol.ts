import type { ActionItemStatus, EmailAnalysis, VisibleEmail } from './types';

/** 콘텐츠 스크립트·사이드 패널 → 서비스 워커 메시지 목록. 새 메시지는 여기에 추가한다. */
export interface Protocol {
  'chat:connection': { req: Record<string, never>; res: { configured: boolean } };
  'chat:openSettings': { req: Record<string, never>; res: null };
  'chat:ask': { req: { messages: { role: 'user' | 'assistant'; content: string }[]; timezone: string; emails: VisibleEmail[]; keyword?: string }; res: { answer: string; sources: EmailAnalysis[]; total: number; included: number; scope?: string } };
  'analyses:getAll': { req: Record<string, never>; res: EmailAnalysis[] };
  'analyses:getForEmails': { req: { emails: VisibleEmail[]; keyword?: string }; res: EmailAnalysis[] };
  'actionItem:setStatus': { req: { id: string; status: ActionItemStatus }; res: null };
}

export type MessageType = keyof Protocol;

export type RequestOf<T extends MessageType> = { type: T } & Protocol[T]['req'];

export type ResponseOf<T extends MessageType> = Protocol[T]['res'];

export type Envelope<T> = { ok: true; data: T } | { ok: false; error: string };

export type Handlers = {
  [T in MessageType]: (req: RequestOf<T>) => Promise<ResponseOf<T>>;
};
