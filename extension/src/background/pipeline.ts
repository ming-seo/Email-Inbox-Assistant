import type { EmailAnalysis, VisibleEmail } from '@/shared/types';
import { analysisCacheStore } from '@/shared/storage';
import { scoreEmail } from '@/features/priority/score';
import { mockAnalyses } from '../../test/fixtures/mock-analyses';

// 규칙 기반 분석. LLM 분석(server/ 경유)으로 바꿀 때 analyze()만 교체한다.
const MODEL = 'rules-v6';

/** 실제 메일이 하나라도 분석되면 샘플 메일은 섞지 않는다. */
const FIXTURES_WHEN_EMPTY_ONLY = true;

function fromFixture(email: VisibleEmail): EmailAnalysis | null {
  const fixture = mockAnalyses.find((a) => a.subject === email.subject.trim());
  if (!fixture) return null;
  return {
    ...fixture,
    messageId: email.messageId,
    receivedAt: email.receivedAt ?? fixture.receivedAt,
    conversationId: email.conversationId,
    actionItems: fixture.actionItems.map((item) => ({ ...item, sourceMessageId: email.messageId })),
  };
}

/** 제목·발신인·미리보기만 보고 규칙으로 판단한다. */
function ruleAnalysis(email: VisibleEmail): EmailAnalysis {
  const { level, reason, actionItems } = scoreEmail(email);
  return {
    messageId: email.messageId,
    subject: email.subject,
    sender: email.sender,
    receivedAt: email.receivedAt ?? new Date().toISOString(),
    priority: { level, reason },
    summary: email.preview.slice(0, 120),
    actionItems,
    analyzedAt: new Date().toISOString(),
    model: MODEL,
    conversationId: email.conversationId,
  };
}

async function analyze(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  return emails.map((e) => fromFixture(e) ?? ruleAnalysis(e));
}

export async function analyzeEmails(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  const cache = await analysisCacheStore.getValue();
  // 이전 버전(mock 등)으로 분석된 결과는 버리고 다시 계산한다.
  const missing = emails.filter((e) => cache[e.messageId]?.model !== MODEL);
  if (missing.length > 0) {
    for (const a of await analyze(missing)) cache[a.messageId] = a;
    await analysisCacheStore.setValue(cache);
  }
  return emails.map((e) => cache[e.messageId]).filter((a): a is EmailAnalysis => a !== undefined);
}

/** 지금까지 분석된 메일 전체 + 아직 화면에서 못 본 샘플 메일 */
export async function getAllAnalyses(): Promise<EmailAnalysis[]> {
  // 예전 빌드가 남긴 결과는 id 규칙이 달라 원본 메일을 찾을 수 없으므로 내보내지 않는다.
  const cached = Object.values(await analysisCacheStore.getValue()).filter((a) => a.model === MODEL);
  if (FIXTURES_WHEN_EMPTY_ONLY && cached.length > 0) return cached;
  const seenSubjects = new Set(cached.map((a) => a.subject));
  const unseenFixtures = mockAnalyses.filter((a) => !seenSubjects.has(a.subject));
  return [...cached, ...unseenFixtures];
}
