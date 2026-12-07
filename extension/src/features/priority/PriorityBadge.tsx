import type { EmailAnalysis } from '@/shared/types';
import { isExpired } from './deadline';

const LABEL = { high: '높음', medium: '보통', low: '낮음' } as const;

export function PriorityBadge({ analysis }: { analysis: EmailAnalysis }) {
  // 분석 뒤에 기한이 지나 버린 메일은 끝난 일이므로 '낮음'으로 보여준다.
  const expired = isExpired(analysis);
  const level = expired ? 'low' : analysis.priority.level;
  const reason = expired ? '기한이 이미 지남' : analysis.priority.reason;
  return (
    <span className={`badge badge--${level}`} title={`${reason}\n${analysis.summary}`}>
      {LABEL[level]}
    </span>
  );
}
