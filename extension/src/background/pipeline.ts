import { browser } from '#imports';
import type { EmailAnalysis, VisibleEmail } from '@/shared/types';
import { actionItemStatusStore, aiBackoffUntilStore, analysisCacheStore, dismissedActionItemsStore } from '@/shared/storage';
import { scoreEmail } from '@/features/priority/score';
import { mockAnalyses } from '../../test/fixtures/mock-analyses';
import { AI_BATCH_SIZE, AI_MODEL_ID, analyzeBatchWithAI, type AiProvider, type EmailInput } from './ai-analysis';

// 분석은 두 가지다.
// - AI 분석: 사용자가 연결 설정에 학교 API 키를 넣었으면 쓴다.
// - 규칙 분석: 키가 없거나 AI 요청이 실패하면 대신 쓴다.
// 버전을 올리면 기존 캐시를 버리고 다시 분석한다. (v10: 받은 편지함 외 폴더가 섞인 캐시 정리)
const RULE_MODEL = 'rules-v14';
const CURRENT_MODELS = new Set([RULE_MODEL, AI_MODEL_ID]);

/** AI 요청이 실패하면 이 시간 동안은 다시 시도하지 않는다. */
const AI_BACKOFF_MS = 5 * 60_000;
/** 동시에 보내는 AI 요청 수 */
const AI_CONCURRENCY = 3;

/** 받은 지 이 기간이 지난 메일의 분석 결과는 지운다. 단, 아직 기한이 남은 할 일이 있으면 남긴다. */
const RETENTION_DAYS = 30;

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
    model: RULE_MODEL,
    conversationId: email.conversationId,
  };
}

/** 쓸 수 있는 AI. 학교 키가 있으면 학교 AI, 없으면 Claude 키. 둘 다 없거나 실패 대기 중이면 null */
async function usableProvider(): Promise<AiProvider | null> {
  if (Date.now() < (await aiBackoffUntilStore.getValue())) return null;
  const { schoolApiKey, claudeApiKey } = await browser.storage.local.get(['schoolApiKey', 'claudeApiKey']);
  if (typeof schoolApiKey === 'string' && schoolApiKey) return { kind: 'school', apiKey: schoolApiKey };
  if (typeof claudeApiKey === 'string' && claudeApiKey) return { kind: 'claude', apiKey: claudeApiKey };
  return null;
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function analyze(emails: VisibleEmail[], provider: AiProvider | null): Promise<EmailAnalysis[]> {
  const results: EmailAnalysis[] = [];
  const rest: VisibleEmail[] = [];
  for (const e of emails) {
    const fixture = fromFixture(e);
    if (fixture) results.push(fixture);
    else rest.push(e);
  }
  if (!provider) return [...results, ...rest.map(ruleAnalysis)];

  const batches = chunk(rest, AI_BATCH_SIZE);
  let failed = false;
  const runBatch = async (batch: VisibleEmail[]) => {
    let ai: EmailAnalysis[] = [];
    if (!failed) {
      try {
        ai = await analyzeBatchWithAI(batch, provider);
      } catch (e) {
        failed = true;
        console.warn('[analysis] AI 분석 실패, 규칙 분석으로 대신합니다.', e);
        await aiBackoffUntilStore.setValue(Date.now() + AI_BACKOFF_MS);
      }
    }
    // AI가 빠뜨렸거나 실패한 메일은 규칙으로 채운다.
    const done = new Set(ai.map((a) => a.messageId));
    results.push(...ai, ...batch.filter((e) => !done.has(e.messageId)).map(ruleAnalysis));
  };

  for (const group of chunk(batches, AI_CONCURRENCY)) await Promise.all(group.map(runBatch));
  return results;
}

function needsAnalysis(cached: EmailAnalysis | undefined, wantAI: boolean): boolean {
  if (!cached) return true;
  if (!CURRENT_MODELS.has(cached.model)) return true; // 예전 버전 결과
  return wantAI && cached.model === RULE_MODEL; // 키가 생겼으면 AI로 다시 분석
}

// 같은 메일을 동시에 두 번 분석하지 않기 위한 진행 중 작업 목록.
// 서비스 워커가 꺼지면 사라져도 되는 값이라 storage에 두지 않는다.
const inflight = new Map<string, Promise<unknown>>();
// 캐시 쓰기를 한 줄로 세워 동시에 쓰다 결과가 덮이지 않게 한다.
let writeQueue: Promise<unknown> = Promise.resolve();

function saveToCache(analyses: EmailAnalysis[]): Promise<void> {
  const write = writeQueue.then(async () => {
    const latest = await analysisCacheStore.getValue();
    for (const a of analyses) latest[a.messageId] = a;
    await analysisCacheStore.setValue(latest);
  });
  writeQueue = write.catch(() => undefined);
  return write;
}

export async function analyzeEmails(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  const cache = await analysisCacheStore.getValue();
  const provider = await usableProvider();
  const stale = emails.filter((e) => needsAnalysis(cache[e.messageId], provider !== null) && !inflight.has(e.messageId));

  if (stale.length > 0) {
    const job = analyze(stale, provider)
      .then(saveToCache)
      .finally(() => stale.forEach((e) => inflight.delete(e.messageId)));
    stale.forEach((e) => inflight.set(e.messageId, job));
  }

  const waiting = new Set(emails.map((e) => inflight.get(e.messageId)).filter((p) => p !== undefined));
  await Promise.all(waiting);

  const latest = await analysisCacheStore.getValue();
  return emails.map((e) => latest[e.messageId]).filter((a): a is EmailAnalysis => a !== undefined);
}

/** 지금까지 분석된 메일 전체 + 아직 화면에서 못 본 샘플 메일 */
export async function getAllAnalyses(): Promise<EmailAnalysis[]> {
  // 예전 빌드가 남긴 결과는 id 규칙이 달라 원본 메일을 찾을 수 없으므로 내보내지 않는다.
  const cached = Object.values(await analysisCacheStore.getValue()).filter((a) => CURRENT_MODELS.has(a.model));
  if (FIXTURES_WHEN_EMPTY_ONLY && cached.length > 0) return cached;
  const seenSubjects = new Set(cached.map((a) => a.subject));
  const unseenFixtures = mockAnalyses.filter((a) => !seenSubjects.has(a.subject));
  return [...cached, ...unseenFixtures];
}

function hasUpcomingTask(a: EmailAnalysis, now: number): boolean {
  return a.actionItems.some((item) => item.due !== null && new Date(item.due).getTime() >= now);
}

/**
 * 남길 분석 결과인지.
 * - 이전 버전 결과는 버린다.
 * - 받은 편지함 최근 목록 범위(가장 오래된 수집 메일 이후)인데 목록에 없으면 삭제·이동된 메일로 보고 버린다.
 *   [확인 필요] 수집이 중간에 행을 놓치면 멀쩡한 메일도 지워진다(다음 동기화 때 다시 분석된다).
 * - 보존 기간이 지났고 남은 할 일이 없으면 버린다.
 */
function shouldKeep(a: EmailAnalysis, inInbox: Set<string>, windowStart: number | null, now: number): boolean {
  if (!CURRENT_MODELS.has(a.model)) return false;
  if (inInbox.has(a.messageId)) return true;
  const received = new Date(a.receivedAt).getTime();
  if (Number.isNaN(received)) return false;
  if (windowStart !== null && received >= windowStart) return false;
  return received >= now - RETENTION_DAYS * 86_400_000 || hasUpcomingTask(a, now);
}

/** 받은 편지함 최근 메일 목록을 분석하고, 캐시를 그 목록에 맞춰 정리한다. */
export async function syncInbox(emails: VisibleEmail[]): Promise<EmailAnalysis[]> {
  const analyses = await analyzeEmails(emails);

  const inInbox = new Set(emails.map((e) => e.messageId));
  const times = emails.map((e) => (e.receivedAt ? new Date(e.receivedAt).getTime() : NaN)).filter((t) => !Number.isNaN(t));
  const windowStart = times.length > 0 ? Math.min(...times) : null;
  const now = Date.now();

  const prune = writeQueue.then(async () => {
    const cache = await analysisCacheStore.getValue();
    const kept: Record<string, EmailAnalysis> = {};
    for (const [id, a] of Object.entries(cache)) if (shouldKeep(a, inInbox, windowStart, now)) kept[id] = a;
    const removed = Object.keys(cache).length - Object.keys(kept).length;
    if (removed === 0) return;
    await analysisCacheStore.setValue(kept);

    // 지워진 메일의 할 일 상태도 정리한다.
    const taskIds = new Set(Object.values(kept).flatMap((a) => a.actionItems.map((item) => item.id)));
    const statuses = await actionItemStatusStore.getValue();
    await actionItemStatusStore.setValue(Object.fromEntries(Object.entries(statuses).filter(([id]) => taskIds.has(id))));
    await dismissedActionItemsStore.setValue((await dismissedActionItemsStore.getValue()).filter((id) => taskIds.has(id)));
    console.info(`[analysis] 받은 편지함 동기화: 분석 결과 ${removed}건 정리`);
  });
  writeQueue = prune.catch(() => undefined);
  await prune;

  return analyses;
}

/** 사용자가 연 메일을 캐시에서 찾는다. 대화 id가 같으면 가장 최근 메일, 없으면 제목으로. */
function findOpened(cache: Record<string, EmailAnalysis>, conversationId: string | undefined, subject: string) {
  const all = Object.values(cache).filter((a) => CURRENT_MODELS.has(a.model));
  const byConversation = conversationId ? all.filter((a) => a.conversationId === conversationId) : [];
  const candidates = byConversation.length > 0 ? byConversation : all.filter((a) => a.subject.trim() === subject.trim());
  return candidates.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
}

/**
 * 사용자가 연 메일의 본문 전체로 그 메일만 다시 분석한다.
 * 본문은 AI 요청에만 쓰고 저장하지 않는다. AI를 쓸 수 없거나 이미 본문으로 분석했으면 그대로 둔다.
 */
export async function refineWithBody(opened: { conversationId?: string; subject: string; body: string }): Promise<EmailAnalysis | null> {
  const body = opened.body.trim();
  if (!body) return null;
  const target = findOpened(await analysisCacheStore.getValue(), opened.conversationId, opened.subject);
  if (!target) return null;
  if (target.analyzedFromBody) return target;
  const provider = await usableProvider();
  if (!provider) return target;

  const input: EmailInput = {
    messageId: target.messageId,
    sender: target.sender,
    subject: target.subject,
    preview: '',
    receivedText: '',
    receivedAt: target.receivedAt,
    conversationId: target.conversationId,
    body,
  };
  try {
    const [refined] = await analyzeBatchWithAI([input], provider);
    if (!refined) return target;
    const result = { ...refined, analyzedFromBody: true };
    await saveToCache([result]);
    return result;
  } catch (e) {
    console.warn('[analysis] 본문 분석 실패, 기존 결과를 유지합니다.', e);
    return target;
  }
}
