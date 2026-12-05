import type { EmailAnalysis } from '@/shared/types';
export function answerChat(body: { messages: { role: 'user' | 'assistant'; content: string }[]; emails: EmailAnalysis[]; timezone: string }, options: { apiKey: string; provider: string; model: string }): Promise<{ answer: string; sourceMessageIds: string[] }>;
