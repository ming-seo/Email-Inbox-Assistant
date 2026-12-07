import type { EmailAnalysis } from '@/shared/types';
import { isExpired } from './deadline';

const LABEL = { high: '높음', medium: '보통', low: '낮음' } as const;

export function PriorityBadge({ analysis }: { analysis: EmailAnalysis }) {
  // 할 일을 다 했거나 분석 뒤에 기한이 지나 버린 메일은 '낮음'으로 보여준다.
  const expired = isExpired(analysis);
  const level = expired ? 'low' : analysis.priority.level;
  const reason = expired ? '할 일이 모두 끝남 (완료 또는 기한 지남)' : analysis.priority.reason;
  return (
    <span className={`badge badge--${level}`} title={`${reason}\n${analysis.summary}`}>
      {LABEL[level]}
    </span>
  );
}
