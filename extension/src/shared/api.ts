import { browser } from '#imports';
import type { Envelope, MessageType, Protocol, ResponseOf } from './protocol';
import type { ActionItemStatus, VisibleEmail } from './types';

async function send<T extends MessageType>(type: T, payload: Protocol[T]['req']): Promise<ResponseOf<T>> {
  const res = (await browser.runtime.sendMessage({ type, ...payload })) as Envelope<ResponseOf<T>> | undefined;
  if (!res) throw new Error(`No handler for message "${type}"`);
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

/**
 * 기능 코드가 데이터를 얻는 유일한 창구.
 * 지금은 서비스 워커가 mock을 돌려주고, 나중에 실제 분석으로 바뀌어도 이 함수들은 그대로다.
 */
export const api = {
  getChatConnection: () => send('chat:connection', {}),
  openChatSettings: () => send('chat:openSettings', {}),
  askChat: (messages: { role: 'user' | 'assistant'; content: string }[], timezone: string, emails: VisibleEmail[], keyword?: string) => send('chat:ask', { messages, timezone, emails, keyword }),
  getAllAnalyses: () => send('analyses:getAll', {}),
  getAnalysesForEmails: (emails: VisibleEmail[]) => send('analyses:getForEmails', { emails }),
  refineWithBody: (opened: { conversationId?: string; subject: string; body: string }) => send('analyses:refineWithBody', opened),
  syncInbox: (emails: VisibleEmail[]) => send('analyses:syncInbox', { emails }),
  setActionItemStatus: (id: string, status: ActionItemStatus) => send('actionItem:setStatus', { id, status }),
  dismissActionItem: (id: string) => send('actionItem:dismiss', { id }),
};
