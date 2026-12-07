// 우선순위 편지함 (담당: 성준용) — 높음으로 분류된 메일만 기한순으로 모아 보여준다.
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/shared/api';
import { actionItemStatusStore, analysisCacheStore, dismissedActionItemsStore } from '@/shared/storage';
import type { EmailAnalysis } from '@/shared/types';
import { byDeadline, formatDeadline, getDeadline, isInPriorityInbox, isUrgent } from './deadline';

export interface PriorityInboxProps {
  /** 메일을 열 수 있는 환경(콘텐츠 스크립트)에서만 전달된다. 없으면 목록은 읽기 전용. */
  onOpen?: (
    messageId: string,
    hint: { subject: string; sender: string; conversationId?: string },
  ) => Promise<boolean>;
  /** 지금 화면에서 읽지 않음으로 보이는 메일들 */
  unreadIds?: ReadonlySet<string>;
}

function initial(sender: string): string {
  return (sender.trim()[0] ?? '?').toUpperCase();
}

export function PriorityInbox({ onOpen, unreadIds }: PriorityInboxProps) {
  const [analyses, setAnalyses] = useState<EmailAnalysis[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .getAllAnalyses()
      .then((all) => {
        setTotal(all.length);
        // 편지함 기준: "내가 해야 할 일이 있는 메일" (README의 required action).
        // 긴급도는 소속이 아니라 기한 칩 색과 정렬 순서로 드러낸다.
        // 기한이 지난 메일은 끝난 일로 보고 뺀다.
        setAnalyses(all.filter((a) => isInPriorityInbox(a)).sort(byDeadline));
      })
      .catch((e: unknown) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    // 할 일 보드에서 상태를 바꾸거나 지워도 바로 반영한다.
    const stops = [analysisCacheStore.watch(load), actionItemStatusStore.watch(load), dismissedActionItemsStore.watch(load)];
    return () => stops.forEach((stop) => stop());
  }, [load]);

  const handleOpen = async (analysis: EmailAnalysis) => {
    const messageId = analysis.messageId;
    setSelected(messageId);
    if (!onOpen) return;
    setNotice(null);
    setOpening(messageId);
    try {
      // 화면 밖 메일이면 어댑터가 목록을 스크롤해 가며 찾는다.
      const opened = await onOpen(messageId, {
        subject: analysis.subject,
        sender: analysis.sender,
        conversationId: analysis.conversationId,
      });
      if (!opened) setNotice('받은 편지함에서 원본 메일을 찾지 못했습니다. 다른 폴더에 있거나 삭제된 메일일 수 있습니다.');
    } finally {
      setOpening(null);
    }
  };

  if (error) return <p className="pinbox__error">불러오기 실패: {error}</p>;
  if (loading) return <p className="pinbox__empty">불러오는 중…</p>;
  if (analyses.length === 0) {
    return (
      <p className="pinbox__empty">
        {total === 0
          ? '아직 분석된 메일이 없습니다. 받은 편지함을 한 번 스크롤해 주세요.'
          : `분석한 메일 ${total}건 중 처리할 일이 있는 메일이 없습니다.`}
      </p>
    );
  }

  const unreadCount = analyses.filter((a) => unreadIds?.has(a.messageId)).length;

  return (
    <div className="pinbox">
      <header className="pinbox__header">
        <span className="pinbox__sort">기한순</span>
        {unreadCount > 0 && (
          <span className="pinbox__unread-filter">
            <span className="pinbox__dot" aria-hidden="true" />안 읽음 {unreadCount}
          </span>
        )}
      </header>

      {notice && <p className="pinbox__notice">{notice}</p>}

      <ul className="pinbox__list" role="listbox">
        {analyses.map((analysis) => {
          const deadline = getDeadline(analysis);
          const unread = unreadIds?.has(analysis.messageId) ?? false;
          const classes = [
            'pinbox__item',
            unread ? 'pinbox__item--unread' : '',
            selected === analysis.messageId ? 'pinbox__item--selected' : '',
            opening === analysis.messageId ? 'pinbox__item--opening' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <li key={analysis.messageId}>
              <div
                role="option"
                tabIndex={0}
                aria-selected={selected === analysis.messageId}
                className={classes}
                onClick={() => void handleOpen(analysis)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  void handleOpen(analysis);
                }}
              >
                <span className="pinbox__avatar" aria-hidden="true">
                  {initial(analysis.sender)}
                </span>

                <div className="pinbox__body">
                  <div className="pinbox__top">
                    <span className="pinbox__sender">{analysis.sender}</span>
                    {unread && <span className="pinbox__unread-pill">안 읽음</span>}
                    {opening === analysis.messageId && <span className="pinbox__sample-pill">여는 중…</span>}
                  </div>
                  <p className="pinbox__subject">{analysis.subject}</p>
                  <p className="pinbox__preview">{analysis.summary}</p>
                  <span className={`pinbox__due${isUrgent(deadline) ? ' pinbox__due--urgent' : ''}`}>
                    {formatDeadline(deadline)}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
