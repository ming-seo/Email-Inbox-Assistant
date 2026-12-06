import { answerChat } from './chat.mjs';
import { browser } from '#imports';
import type { EmailAnalysis } from '@/shared/types';
import type { Handlers } from '@/shared/protocol';
import { actionItemStatusStore } from '@/shared/storage';
import { analyzeEmails, getAllAnalyses } from './pipeline';

async function withStatusOverrides(analyses: EmailAnalysis[]): Promise<EmailAnalysis[]> {
  const overrides = await actionItemStatusStore.getValue();
  return analyses.map((a) => ({
    ...a,
    actionItems: a.actionItems.map((item) => ({ ...item, status: overrides[item.id] ?? item.status })),
  }));
}

export const handlers: Handlers = {
  'chat:connection': async () => ({ configured: Boolean((await browser.storage.local.get('schoolApiKey')).schoolApiKey) }),
  'chat:openSettings': async () => { await browser.runtime.openOptionsPage(); return null; },
  'chat:ask': async ({ messages, timezone, emails: visible, keyword }) => {
    if (!Array.isArray(visible)) throw new Error('메일 목록 형식이 올바르지 않습니다.');
    const all: EmailAnalysis[] = visible.map(email => ({
      messageId: email.messageId, subject: email.subject, sender: email.sender,
      summary: email.preview, receivedAt: email.receivedAt ?? '',
      priority: { level: 'low', reason: '우선순위 미분석' }, actionItems: [],
      analyzedAt: new Date().toISOString(), model: 'outlook-preview',
    }));
    const emails = all.slice(0, 100);
    const apiKey = (await browser.storage.local.get('schoolApiKey')).schoolApiKey;
    if (typeof apiKey !== 'string' || !apiKey) throw new Error('연결 설정에서 본인의 학교 API 키를 입력해 주세요.');
    if (!emails.length) throw new Error('현재 화면에서 메일을 찾지 못했습니다. 메일 목록을 표시한 뒤 다시 질문해 주세요.');
    let result;
    try { result = await answerChat({ messages, timezone, emails }, { apiKey, provider: 'postech', model: 'gpt-6.1-sol' }); }
    catch (e) {
      if (e instanceof TypeError) throw new Error('학교 AI에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');
      if (e instanceof Error && e.name === 'TimeoutError') throw new Error('답변 시간이 초과되었습니다. 다시 시도해 주세요.');
      throw e;
    }
    return { answer: result.answer, sources: emails.filter(e => result.sourceMessageIds.includes(e.messageId)), total: all.length, included: emails.length };
  },
  'analyses:getAll': async () => withStatusOverrides(await getAllAnalyses()),

  'analyses:getForEmails': async ({ emails }) => withStatusOverrides(await analyzeEmails(emails)),

  'actionItem:setStatus': async ({ id, status }) => {
    const overrides = await actionItemStatusStore.getValue();
    await actionItemStatusStore.setValue({ ...overrides, [id]: status });
    return null;
  },
};
