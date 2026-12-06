import type { EmailAnalysis, PriorityLevel, VisibleEmail } from '@/shared/types';
import { hashString } from '@/shared/utils/hash';
import { analysisCacheStore } from '@/shared/storage';
import { mockAnalyses } from '../../test/fixtures/mock-analyses';

// 현재는 mock 모드. 실제 LLM 분석(server/ 경유)으로 바꿀 때 analyze()만 교체한다.
const MODEL = 'mock';

function fromFixture(email: VisibleEmail): EmailAnalysis | null {
  const fixture = mockAnalyses.find((a) => a.subject === email.subject.trim());
  if (!fixture) return null;
  return {
    ...fixture,
    messageId: email.messageId,
    receivedAt: email.receivedAt ?? fixture.receivedAt,
    actionItems: fixture.actionItems.map((item) => ({ ...item, sourceMessageId: email.messageId })),
  };
}

// 샘플 메일이 아닌 메일도 화면에 무언가 보이도록 결정적인 가짜 결과를 만든다.
function fakeAnalysis(email: VisibleEmail): EmailAnalysis {
  const levels: PriorityLevel[] = ['high', 'medium', 'low'];
  const level = levels[parseInt(hashString(email.messageId).slice(0, 2), 16) % 3] ?? 'low';
  return {
    messageId: email.messageId,
    subject: email.subject,
    sender: email.sender,
    receivedAt: email.receivedAt ?? new Date().toISOString(),
    priority: { level, reason: 'mock 데이터 (분석 미연결)' },
    summary: email.preview.slice(0, 60),
    actionItems: [],
    analyzedAt: new Date().toISOString(),
    model: MODEL,
  };
}

async function analyze(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  return emails.map((e) => fromFixture(e) ?? fakeAnalysis(e));
}

export async function analyzeEmails(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  const cache = await analysisCacheStore.getValue();
  const missing = emails.filter((e) => !cache[e.messageId]);
  if (missing.length > 0) {
    for (const a of await analyze(missing)) cache[a.messageId] = a;
    await analysisCacheStore.setValue(cache);
  }
  return emails.map((e) => cache[e.messageId]).filter((a): a is EmailAnalysis => a !== undefined);
}

/** 지금까지 분석된 메일 전체 + 아직 화면에서 못 본 샘플 메일 */
export async function getAllAnalyses(): Promise<EmailAnalysis[]> {
  const cached = Object.values(await analysisCacheStore.getValue());
  const seenSubjects = new Set(cached.map((a) => a.subject));
  const unseenFixtures = mockAnalyses.filter((a) => !seenSubjects.has(a.subject));
  return [...cached, ...unseenFixtures];
}
