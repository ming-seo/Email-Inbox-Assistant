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
  'analyses:getAll': async () => withStatusOverrides(await getAllAnalyses()),

  'analyses:getForEmails': async ({ emails }) => withStatusOverrides(await analyzeEmails(emails)),

  'actionItem:setStatus': async ({ id, status }) => {
    const overrides = await actionItemStatusStore.getValue();
    await actionItemStatusStore.setValue({ ...overrides, [id]: status });
    return null;
  },
};
