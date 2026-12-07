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
/** 읽기 창에 열린 메일 */
export interface OpenMessage {
  /** 주소창 /mail/<폴더>/id/<대화 id>의 대화 id. 목록 행의 data-convid와 같다. */
  conversationId: string;
  subject: string;
  body: string;
}

/** messageId로 못 찾을 때 쓰는 보조 단서 (제목·발신인은 화면에 그대로 보인다) */
export interface MessageHint {
  subject?: string;
  sender?: string;
  /** 있으면 주소 이동으로 바로 연다 (가장 안정적) */
  conversationId?: string;
}

export interface NavItemOptions {
  label: string;
  /** 오른쪽에 표시할 숫자 배지. 0이면 표시하지 않는다. */
  count?: number;
  onClick: () => void;
}

export interface OutlookAdapter {
  /** 수신함 목록에서 지금 화면에 렌더링된 메일들 */
  getVisibleEmails(): VisibleEmail[];
  /**
   * 지금 읽기 창에 열려 있는 메일. 본문이 아직 안 그려졌거나 메일이 열려 있지 않으면 null.
   * 대화(스레드)면 화면에 펼쳐진 메일 본문을 모두 이어 붙인다.
   */
  getOpenMessage(): OpenMessage | null;
  /** 지금 받은 편지함을 보고 있는지 (다른 폴더·검색 결과면 false) */
  isInboxView(): boolean;
  /**
   * 목록을 위에서부터 훑어 최근 메일을 limit개까지 모은다. 끝나면 원래 스크롤 위치로 되돌린다.
   * 가상 스크롤이라 화면에 그려진 행만 읽을 수 있어서 직접 스크롤하며 모아야 한다.
   */
  collectRecentEmails(limit: number): Promise<VisibleEmail[]>;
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
  /** 지금 화면 목록에 해당 메일의 행이 있는지 (가상 스크롤이라 없을 수 있다) */
  hasRow(messageId: string): boolean;
  /**
   * 목록을 스크롤해 가며 해당 메일을 찾아 연다.
   * 가상 스크롤 때문에 화면 밖 메일은 DOM에 없으므로 직접 찾아 들어가야 한다.
   */
  revealMessage(messageId: string, hint?: MessageHint): Promise<boolean>;
  /**
   * 좌측 폴더 목록에 항목을 추가한다. 이미 같은 id가 있으면 아무것도 하지 않는다.
   * Outlook이 폴더 목록을 다시 그리면 사라지므로 주기적으로 다시 호출해야 한다.
   * 반환값을 호출하면 항목을 제거한다. 목록을 못 찾으면 null.
   */
  injectNavItem(id: string, options: NavItemOptions): (() => void) | null;
  /** 좌측 폴더 목록에서 우리 항목이 선택 상태인지 표시 */
  setNavItemActive(id: string, active: boolean): void;
  /** 메일 목록 창의 화면상 위치. 목록 화면이 아니면 null. */
  getListPaneRect(): DOMRect | null;
}
