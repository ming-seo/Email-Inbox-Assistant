import type { EmailAnalysis } from '@/shared/types';

const LABEL = { high: '높음', medium: '보통', low: '낮음' } as const;

export function PriorityBadge({ analysis }: { analysis: EmailAnalysis }) {
  const { level, reason } = analysis.priority;
  return (
    <span className={`badge badge--${level}`} title={`${reason}\n${analysis.summary}`}>
      {LABEL[level]}
    </span>
  );
}
