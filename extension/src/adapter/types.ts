import type { VisibleEmail } from '@/shared/types';

export interface CalendarDayCell {
  /** YYYY-MM-DD */
  date: string;
  el: HTMLElement;
}

/**
 * Outlook 화면과 닿는 유일한 경계. 기능 코드는 이 인터페이스만 쓰고 Outlook DOM을 직접 건드리지 않는다.
 * 새 함수가 필요하면 조민서에게 제안한다.
 */
export interface OutlookAdapter {
  /** 수신함 목록에서 지금 화면에 렌더링된 메일들 */
  getVisibleEmails(): VisibleEmail[];
  /** 목록이 바뀔 때(스크롤, 폴더 이동, 새 메일) 호출. 반환값을 호출하면 감시를 멈춘다. */
  observeListChanges(cb: () => void): () => void;
  /** 해당 메일 행에 요소를 삽입한다. 같은 slot에 이미 있으면 교체한다. 행을 못 찾으면 false. */
  injectIntoRow(messageId: string, el: HTMLElement, slot: string): boolean;
  /** 제안 순서대로 목록을 재정렬한다. */
  reorder(messageIds: string[]): void;
  /** 캘린더 화면의 날짜 칸들 (캘린더 화면이 아니면 빈 배열) */
  getCalendarDayCells(): CalendarDayCell[];
  /** 원본 메일을 연다. 행을 못 찾으면 false. */
  openMessage(messageId: string): boolean;
}
