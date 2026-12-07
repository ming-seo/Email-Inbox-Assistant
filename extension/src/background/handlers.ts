import { answerChat } from './chat.mjs';
import { browser } from '#imports';
import type { EmailAnalysis } from '@/shared/types';
import type { Handlers } from '@/shared/protocol';
import { actionItemStatusStore, dismissedActionItemsStore } from '@/shared/storage';
import { mergeDuplicates } from './duplicates';
import { analyzeEmails, getAllAnalyses, refineWithBody, syncInbox } from './pipeline';

/** 사용자가 바꾼 할 일 상태를 반영하고, 지운 할 일은 뺀다. */
async function withStatusOverrides(analyses: EmailAnalysis[]): Promise<EmailAnalysis[]> {
  const overrides = await actionItemStatusStore.getValue();
  const dismissed = new Set(await dismissedActionItemsStore.getValue());
  return analyses.map((a) => {
    const actionItems = a.actionItems
      .filter((item) => !dismissed.has(item.id))
      .map((item) => ({ ...item, status: overrides[item.id] ?? item.status }));
    // 할 일을 전부 지운 메일은 사용자가 처리할 게 없다고 판단한 것이므로 우선순위도 내린다.
    const allDismissed = a.actionItems.length > 0 && actionItems.length === 0;
    return {
      ...a,
      actionItems,
      priority: allDismissed ? { level: 'low', reason: '할 일 보드에서 지움' } : a.priority,
    };
  });
}

/**
 * 화면에 보낼 분석 결과. 사용자 상태를 반영하고 같은 공지가 여러 번 온 메일의 할 일을 하나로 합친다.
 * 일부 메일만 요청해도 합치는 기준은 전체 결과로 잡아야 해서 저장된 전체를 함께 본다.
 */
async function present(analyses: EmailAnalysis[]): Promise<EmailAnalysis[]> {
  const byId = new Map((await getAllAnalyses()).map((a) => [a.messageId, a]));
  for (const a of analyses) byId.set(a.messageId, a);
  const merged = new Map(mergeDuplicates(await withStatusOverrides([...byId.values()])).map((a) => [a.messageId, a]));
  return analyses.map((a) => merged.get(a.messageId)!);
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
  'analyses:syncInbox': async ({ emails }) => present(await syncInbox(emails)),
  'analyses:refineWithBody': async (opened) => {
    const refined = await refineWithBody(opened);
    return refined ? (await present([refined]))[0]! : null;
  },
  'analyses:getAll': async () => present(await getAllAnalyses()),

  'analyses:getForEmails': async ({ emails }) => present(await analyzeEmails(emails)),

  'actionItem:setStatus': async ({ id, status }) => {
    const overrides = await actionItemStatusStore.getValue();
    await actionItemStatusStore.setValue({ ...overrides, [id]: status });
    return null;
  },

  'actionItem:dismiss': async ({ id }) => {
    const dismissed = await dismissedActionItemsStore.getValue();
    if (!dismissed.includes(id)) await dismissedActionItemsStore.setValue([...dismissed, id]);
    return null;
  },
};
