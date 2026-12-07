// Priority Inbox (담당: 성준용) — 시작 지점. 지금은 각 행에 mock 우선순위 배지만 붙인다.
import { createRoot } from 'react-dom/client';
import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';
import { api } from '@/shared/api';
import { createIsolatedRoot } from '@/shared/ui/isolated-root';
import { PriorityBadge } from './PriorityBadge';
import { isInPriorityInbox } from './deadline';
import badgeCss from './badge.css?inline';

export function mountPriorityInbox(ctx: ContentScriptContext, adapter: OutlookAdapter) {
  const mounted = new Map<string, HTMLElement>();

  const render = async () => {
    // 받은 편지함 메일만 분석한다. 다른 폴더(보낸 편지함 등)는 할 일·우선순위 대상이 아니다.
    if (!adapter.isInboxView()) return;
    const emails = adapter.getVisibleEmails();
    if (emails.length === 0) return;

    const analyses = await api.getAnalysesForEmails(emails);
    const fresh = analyses.filter((a) => !mounted.get(a.messageId)?.isConnected);
    if (fresh.length > 0) {
      const by = (lv: string) => fresh.filter((a) => a.priority.level === lv).length;
      console.info(
        `[priority] 새로 표시한 메일 ${fresh.length}건 (높음 ${by('high')} / 보통 ${by('medium')} / 낮음 ${by('low')}), ` +
          `우선순위 편지함 대상 ${fresh.filter((a) => isInPriorityInbox(a)).length}건, ` +
          `판단 ${[...new Set(fresh.map((a) => a.model))].join(', ')}`,
      );
    }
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
