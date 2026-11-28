// Priority Inbox (담당: 성준용) — 시작 지점. 지금은 각 행에 mock 우선순위 배지만 붙인다.
import { createRoot } from 'react-dom/client';
import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';
import { api } from '@/shared/api';
import { createIsolatedRoot } from '@/shared/ui/isolated-root';
import { PriorityBadge } from './PriorityBadge';
import badgeCss from './badge.css?inline';

export function mountPriorityInbox(ctx: ContentScriptContext, adapter: OutlookAdapter) {
  const mounted = new Map<string, HTMLElement>();

  const render = async () => {
    const emails = adapter.getVisibleEmails();
    if (emails.length === 0) return;

    const analyses = await api.getAnalysesForEmails(emails);
    for (const analysis of analyses) {
      if (mounted.get(analysis.messageId)?.isConnected) continue;

      const { host, container } = createIsolatedRoot('eia-priority-badge', badgeCss);
      createRoot(container).render(<PriorityBadge analysis={analysis} />);
      if (adapter.injectIntoRow(analysis.messageId, host, 'priority')) {
        mounted.set(analysis.messageId, host);
      }
    }
  };

  const stop = adapter.observeListChanges(() => void render().catch(console.error));
  ctx.onInvalidated(stop);
  void render().catch(console.error);
}
