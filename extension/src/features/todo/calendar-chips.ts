// To-Do Board 캘린더 칩 (담당: 최주연) — 시작 지점.
// adapter.getCalendarDayCells()가 구현되면 due 날짜에 맞는 칸에 칩을 삽입한다.

import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';

import {
  mountOpenMessageHandler,
} from './open-message';

// To-Do 기능의 Outlook 연동 진입점
export function mountCalendarChips(
  ctx: ContentScriptContext,
  adapter: OutlookAdapter,
) {
  // 원본 이메일 열기 요청 수신
  mountOpenMessageHandler(ctx, adapter);

  // TODO:
  // 추후 Outlook 자체 캘린더 연동
}
