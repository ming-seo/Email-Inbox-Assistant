// 사용자가 메일을 열면 본문 전체로 그 메일의 우선순위·할 일을 다시 분석한다.
// 목록 미리보기(약 250자)에 없던 마감·할 일을 잡기 위함. 본문은 분석 요청에만 쓰고 저장하지 않는다.
import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';
import { api } from '@/shared/api';

const CHECK_MS = 1000;

export function mountRefineOnOpen(ctx: ContentScriptContext, adapter: OutlookAdapter) {
  // 이번 페이지에서 이미 보낸 대화. 같은 메일을 다시 열어도 또 보내지 않는다(백그라운드도 한 번만 분석한다).
  const sent = new Set<string>();
  // 본문이 다 그려질 때까지 기다리기 위해, 같은 본문이 두 번 연속 읽히면 보낸다.
  let pending: { conversationId: string; length: number } | null = null;

  const check = () => {
    const opened = adapter.getOpenMessage();
    if (!opened || sent.has(opened.conversationId)) {
      pending = null;
      return;
    }
    if (pending?.conversationId !== opened.conversationId || pending.length !== opened.body.length) {
      pending = { conversationId: opened.conversationId, length: opened.body.length };
      return;
    }
    pending = null;
    sent.add(opened.conversationId);
    api
      .refineWithBody(opened)
      .then((refined) => {
        if (refined?.analyzedFromBody) {
          console.info(`[analysis] 연 메일을 본문으로 다시 분석함: 우선순위 ${refined.priority.level}, 할 일 ${refined.actionItems.length}건`);
        }
      })
      .catch((e: unknown) => console.warn('[analysis] 본문 분석 요청 실패', e));
  };

  const timer = setInterval(check, CHECK_MS);
  ctx.onInvalidated(() => clearInterval(timer));
}
