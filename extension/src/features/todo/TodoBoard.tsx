// To-Do Board (담당: 최주연) — 시작 지점. 지금은 mock 할 일을 3단으로 나열하고 상태만 바꿀 수 있다.
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/shared/api';
import { actionItemStatusStore } from '@/shared/storage';
import type { ActionItem, ActionItemStatus } from '@/shared/types';

const COLUMNS: { status: ActionItemStatus; title: string }[] = [
  { status: 'not_started', title: '시작 전' },
  { status: 'in_progress', title: '진행 중' },
  { status: 'done', title: '완료' },
];

export function TodoBoard() {
  const [items, setItems] = useState<ActionItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .getAllAnalyses()
      .then((analyses) => setItems(analyses.flatMap((a) => a.actionItems)))
      .catch((e: unknown) => setError(String(e)));
  }, []);

  useEffect(() => {
    load();
    return actionItemStatusStore.watch(load);
  }, [load]);

  if (error) return <p className="todo__error">불러오기 실패: {error}</p>;

  return (
    <div className="todo">
      {COLUMNS.map((col) => (
        <section key={col.status} className="todo__column">
          <h2 className="todo__title">{col.title}</h2>
          {items
            .filter((item) => item.status === col.status)
            .map((item) => (
              <article key={item.id} className="todo__card">
                <p className="todo__task">{item.task}</p>
                {item.due && <p className="todo__due">{new Date(item.due).toLocaleString('ko-KR')}</p>}
                <select
                  value={item.status}
                  onChange={(e) => void api.setActionItemStatus(item.id, e.target.value as ActionItemStatus)}
                >
                  {COLUMNS.map((c) => (
                    <option key={c.status} value={c.status}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </article>
            ))}
        </section>
      ))}
    </div>
  );
}
