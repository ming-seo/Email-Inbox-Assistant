import { browser } from '#imports';
import type { EmailAnalysis } from '@/shared/types';
import type { Handlers } from '@/shared/protocol';
import { actionItemStatusStore, dismissedActionItemsStore } from '@/shared/storage';
import { mergeDuplicates } from './duplicates';
import { analyzeEmails, getAllAnalyses, refineWithBody, syncInbox } from './pipeline';

/** 챗봇이 한 번에 참고하는 메일 수 (로컬 서버 `MAX_CHAT_EMAILS`와 같게). */
const CHAT_MAX_EMAILS = 300;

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
  'chat:connection': async () => {
    try { const res = await fetch('http://127.0.0.1:8787/health', { signal: AbortSignal.timeout(3000), redirect: 'error' }); const data = await res.json(); return { configured: res.ok && data.ok === true && data.configured === true }; }
    catch { return { configured: false }; }
  },
  'chat:openSettings': async () => { await browser.runtime.openOptionsPage(); return null; },
  'chat:ask': async ({ messages, timezone, emails: visible }) => {
    if (!Array.isArray(visible)) throw new Error('메일 목록 형식이 올바르지 않습니다.');
    // 우선순위·할 일과 같은 분석 결과(받은 편지함 최근 메일)를 참고한다.
    // 아직 분석되지 않은 화면 속 메일만 미리보기로 덧붙인다.
    const analyzed = await present(await getAllAnalyses());
    const known = new Set(analyzed.map(a => a.messageId));
    const previews: EmailAnalysis[] = visible.filter(email => !known.has(email.messageId)).map(email => ({
      messageId: email.messageId, subject: email.subject, sender: email.sender,
      summary: email.preview, receivedAt: email.receivedAt ?? '',
      priority: { level: 'low', reason: '우선순위 미분석' }, actionItems: [],
      analyzedAt: new Date().toISOString(), model: 'outlook-preview',
    }));
    const all = [...analyzed, ...previews].sort((a, b) => (Date.parse(b.receivedAt) || 0) - (Date.parse(a.receivedAt) || 0));
    const emails = all.slice(0, CHAT_MAX_EMAILS);
    if (!emails.length) throw new Error('받은 편지함을 열어 메일 분석이 끝난 뒤 다시 질문해 주세요.');
    const records = emails.map(({ messageId, subject, sender, receivedAt, summary, priority, actionItems, model }) => ({
      messageId, subject, sender, receivedAt, summary, priority, model,
      actionItems: actionItems.map(({ task, due, status }) => ({ task, due, status })),
    }));
    let response: Response;
    try { response = await fetch('http://127.0.0.1:8787/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, timezone, emails: records }), signal: AbortSignal.timeout(95000), redirect: 'error',
    }); } catch { throw new Error('로컬 서버에 연결하지 못했습니다. 서버 실행 창이 켜져 있는지 확인해 주세요.'); }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '학교 AI 요청에 실패했습니다.');
    if (typeof result.answer !== 'string' || !Array.isArray(result.sourceMessageIds)) throw new Error('잘못된 서버 응답입니다.');
    const scope = `받은 편지함 최근 메일 ${emails.length}통의 분석 결과(제목·요약·할 일)를 참조했습니다.`;
    return { answer: result.answer, sources: emails.filter(e => result.sourceMessageIds.includes(e.messageId)), total: all.length, included: emails.length, scope };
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
