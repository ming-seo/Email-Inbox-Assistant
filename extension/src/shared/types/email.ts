// 팀 간 계약. 필드 추가는 optional로만, 이름 변경·삭제는 팀 합의 후 (CONTRIBUTING.md 2장).

export type PriorityLevel = 'high' | 'medium' | 'low';

export type ActionItemStatus = 'not_started' | 'in_progress' | 'done';

export interface ActionItem {
  id: string;
  task: string;
  /** ISO-8601, 기한이 없으면 null */
  due: string | null;
  status: ActionItemStatus;
  sourceMessageId: string;
}

export interface EmailAnalysis {
  /** 사용자가 메일을 열었을 때 본문 전체로 다시 분석했는지 (본문 자체는 저장하지 않는다) */
  analyzedFromBody?: boolean;
  body?: string;
  bodyTruncated?: boolean;
  webLink?: string;
  /** DOM 단계에서는 어댑터가 만든 임시 ID [미확정] */
  messageId: string;
  subject: string;
  sender: string;
  /** ISO-8601. DOM에서 읽은 메일은 정확한 시각을 모를 수 있다. */
  receivedAt: string;
  priority: { level: PriorityLevel; reason: string };
  summary: string;
  actionItems: ActionItem[];
  analyzedAt: string;
  model: string;
  /** Outlook 대화 id (원본 메일 열기에 사용) */
  conversationId?: string;
}

/** 어댑터가 Outlook 목록 화면에서 읽어 온 메일 한 줄 */
export interface VisibleEmail {
  messageId: string;
  /** 표시 이름 */
  sender: string;
  senderAddress?: string;
  subject: string;
  /** Outlook 서버 미리보기 (본문 앞 약 250자) */
  preview: string;
  /** 화면에 표시된 시각 문자열 그대로 (예: "오후 3:12") */
  receivedText: string;
  /** ISO-8601. 시각을 해석하지 못하면 없음 */
  receivedAt?: string;
  /** 읽지 않은 메일인지. DOM에서 판별하지 못하면 undefined. */
  isUnread?: boolean;
  /** Outlook 대화 id. 주소창의 /mail/inbox/id/<여기> 와 같은 값이라 메일을 바로 열 수 있다. */
  conversationId?: string;
}
