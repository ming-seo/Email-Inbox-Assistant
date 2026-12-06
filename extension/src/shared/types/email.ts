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
}
