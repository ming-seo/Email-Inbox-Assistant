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
  'chat:connection': async () => {
    try { const res = await fetch('http://127.0.0.1:8787/health', { signal: AbortSignal.timeout(3000), redirect: 'error' }); const data = await res.json(); return { configured: res.ok && data.ok === true && data.configured === true }; }
    catch { return { configured: false }; }
  },
  'chat:openSettings': async () => { await browser.runtime.openOptionsPage(); return null; },
  'chat:ask': async ({ messages, timezone, emails: visible, keyword }) => {
    if (!Array.isArray(visible)) throw new Error('메일 목록 형식이 올바르지 않습니다.');
    const all: EmailAnalysis[] = visible.map(email => ({
      messageId: email.messageId, subject: email.subject, sender: email.sender,
      summary: email.preview, receivedAt: '',
      priority: { level: 'low', reason: '우선순위 미분석' }, actionItems: [],
      analyzedAt: new Date().toISOString(), model: 'outlook-preview',
    }));
    const emails = all.slice(0, 100);
    if (!emails.length) throw new Error('현재 화면에 메일 목록을 표시한 뒤 다시 질문해 주세요.');
    let response: Response;
    try { response = await fetch('http://127.0.0.1:8787/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, timezone, emails }), signal: AbortSignal.timeout(60000), redirect: 'error',
    }); } catch { throw new Error('로컬 서버에 연결하지 못했습니다. 서버 실행 창이 켜져 있는지 확인해 주세요.'); }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '학교 AI 요청에 실패했습니다.');
    if (typeof result.answer !== 'string' || !Array.isArray(result.sourceMessageIds)) throw new Error('잘못된 서버 응답입니다.');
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
