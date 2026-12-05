
import { TodoCalendar } from './TodoCalendar';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/shared/api';
import {
  actionItemStatusStore,
  analysisCacheStore,
} from '@/shared/storage';
import type {
  ActionItem,
  ActionItemStatus,
} from '@/shared/types';

const COLUMNS: {
  status: ActionItemStatus;
  title: string;
}[] = [
  { status: 'not_started', title: '시작 전' },
  { status: 'in_progress', title: '진행 중' },
  { status: 'done', title: '완료' },
];

type TodoItem = ActionItem & {
  sender: string;
  subject: string;
};

type SortOrder = 'due_asc' | 'due_desc';

// 날짜를 기준으로 D-day 계산
function getDaysLeft(due: string | null): number | null {
  if (!due) return null;

  const target = new Date(due);
  const today = new Date();

  if (Number.isNaN(target.getTime())) return null;

  const targetDay = Date.UTC(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  );

  const todayDay = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  return (targetDay - todayDay) / 86400000;
}

function getDDay(due: string | null): string {
  const days = getDaysLeft(due);

  if (days === null) return '기한 없음';
  if (days === 0) return 'D-Day';
  if (days < 0) return `D+${Math.abs(days)}`;

  return `D-${days}`;
}

function formatDue(due: string | null): string {
  if (!due) return '기한 없음';

  const date = new Date(due);

  if (Number.isNaN(date.getTime())) {
    return '기한 없음';
  }

  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
}

function getDueTime(due: string | null): number | null {
  if (!due) return null;

  const time = new Date(due).getTime();

  return Number.isNaN(time) ? null : time;
}

export function TodoBoard() {
  const [items, setItems] = useState<TodoItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [sortOrder, setSortOrder] =
    useState<SortOrder>('due_asc');

  const [draggedId, setDraggedId] =
    useState<string | null>(null);

  const [dragOverColumn, setDragOverColumn] =
    useState<ActionItemStatus | null>(null);

  const [savingId, setSavingId] =
    useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] =
    useState<string | null>(null);

  // 팀 공통 API에서 할 일과 메일 정보 불러오기
  const load = useCallback(async () => {
    try {
      const analyses = await api.getAllAnalyses();

      const tasks: TodoItem[] = analyses.flatMap(
        (analysis) =>
          analysis.actionItems.map((item) => ({
            ...item,
            sender: analysis.sender,
            subject: analysis.subject,
          })),
      );

      setItems(tasks);
      setError(null);
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // 저장소 변경 감지
  useEffect(() => {
    void load();

    const stopStatusWatch = actionItemStatusStore.watch(() => {
      void load();
    });

    const stopCacheWatch = analysisCacheStore.watch(() => {
      void load();
    });

    return () => {
      stopStatusWatch();
      stopCacheWatch();
    };
  }, [load]);

  // 할 일 상태 변경 및 저장
  async function changeStatus(
    id: string,
    status: ActionItemStatus,
  ) {
    if (savingId !== null) return;

    const item = items.find((task) => task.id === id);

    if (!item || item.status === status) return;

    setSavingId(id);
    setError(null);

    try {
      await api.setActionItemStatus(id, status);
      await load();
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setSavingId(null);
    }
  }

  // 캘린더에서 할 일을 선택하면 해당 카드로 이동
  function focusItem(id: string) {
    setSelectedItemId(id);

    const card = document.getElementById(
      `todo-card-${id}`,
    );

    card?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }

  // 상태별 필터링 및 마감일 정렬
  function getColumnItems(status: ActionItemStatus) {
    return items
      .filter((item) => item.status === status)
      .sort((a, b) => {
        const dateA = getDueTime(a.due);
        const dateB = getDueTime(b.due);

        // 기한 없는 할 일은 항상 마지막
        if (dateA === null && dateB === null) return 0;
        if (dateA === null) return 1;
        if (dateB === null) return -1;

        return sortOrder === 'due_asc'
          ? dateA - dateB
          : dateB - dateA;
      });
  }

  return (
    <div className="todo">

      {/* 보드 상단 */}
      <header className="todo__header">
        <div>
          <h1 className="todo__heading">할 일 보드</h1>
          <p className="todo__subtitle">
            이메일에서 추출한 할 일을 관리하세요.
          </p>
        </div>

        <button
          className="todo__refresh"
          onClick={() => void load()}
          type="button"
          disabled={savingId !== null}
        >
          새로고침
        </button>
      </header>

      {/* 전체 할 일 현황 */}
      <div className="todo__summary">
        <div>
          <span>전체</span>
          <strong>{items.length}</strong>
        </div>

        <div>
          <span>미완료</span>
          <strong>
            {items.filter((item) => item.status !== 'done').length}
          </strong>
        </div>

        <div>
          <span>완료</span>
          <strong>
            {items.filter((item) => item.status === 'done').length}
          </strong>
        </div>
      </div>

      {/* 정렬 옵션 */}
      <div className="todo__toolbar">
        <span>총 {items.length}개의 할 일</span>

        <select
          aria-label="할 일 정렬"
          value={sortOrder}
          onChange={(e) =>
            setSortOrder(e.target.value as SortOrder)
          }
        >
          <option value="due_asc">기한 빠른 순</option>
          <option value="due_desc">기한 늦은 순</option>
        </select>
      </div>

      {/* 데이터 로딩 및 오류 */}
      {loading && (
        <p className="todo__notice">불러오는 중...</p>
      )}

      {error && (
        <p className="todo__error" role="alert">
          오류: {error}
        </p>
      )}

      {/* 캘린더 + 칸반 보드 */}
      <div className="todo__workspace">

        {/* 캘린더 */}
        <TodoCalendar
          items={items}
          onItemClick={focusItem}
        />

        {/* 칸반 보드 */}
        <div className="todo__board">

          {COLUMNS.map((col) => {
            const columnItems = getColumnItems(col.status);

            return (
              <section
                key={col.status}
                className={[
                  'todo__column',
                  `todo__column--${col.status}`,
                  dragOverColumn === col.status
                    ? 'todo__column--drag-over'
                    : '',
                ].join(' ')}

                onDragOver={(e) => {
                  if (!draggedId || savingId !== null) return;

                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setDragOverColumn(col.status);
                }}

                onDragLeave={(e) => {
                  if (
                    !(e.relatedTarget instanceof Node) ||
                    !e.currentTarget.contains(e.relatedTarget)
                  ) {
                    setDragOverColumn(null);
                  }
                }}

                onDrop={(e) => {
                  e.preventDefault();

                  const id = draggedId;

                  setDraggedId(null);
                  setDragOverColumn(null);

                  if (id) {
                    void changeStatus(id, col.status);
                  }
                }}
              >

                {/* 상태별 열 제목 */}
                <div className="todo__column-header">
                  <span className="todo__status-dot" />

                  <h2 className="todo__title">
                    {col.title}
                  </h2>

                  <span className="todo__count">
                    {columnItems.length}
                  </span>
                </div>

                {/* 할 일이 없는 경우 */}
                {columnItems.length === 0 && (
                  <div className="todo__empty">
                    할 일이 없습니다.
                  </div>
                )}

                {/* 할 일 카드 */}
                {columnItems.map((item) => {
                  const days = getDaysLeft(item.due);

                  const urgent =
                    item.status !== 'done' &&
                    days !== null &&
                    days <= 1;

                  return (
                    <article
                      key={item.id}
                      id={`todo-card-${item.id}`}
                      tabIndex={-1}

                      className={[
                        'todo__card',
                        draggedId === item.id
                          ? 'todo__card--dragging'
                          : '',
                        selectedItemId === item.id
                          ? 'todo__card--selected'
                          : '',
                      ].join(' ')}

                      draggable={savingId === null}

                      onDragStart={(e) => {
                        setDraggedId(item.id);

                        e.dataTransfer.effectAllowed = 'move';

                        e.dataTransfer.setData(
                          'text/plain',
                          item.id,
                        );
                      }}

                      onDragEnd={() => {
                        setDraggedId(null);
                        setDragOverColumn(null);
                      }}
                    >

                      {/* 할 일 제목 */}
                      <p className="todo__task">
                        {item.task}
                      </p>

                      {/* 보낸 사람 */}
                      <p className="todo__sender">
                        {item.sender}
                      </p>

                      {/* 마감 기한 및 D-day */}
                      <div className="todo__deadline">
                        <span
                          className={[
                            'todo__dday',
                            urgent
                              ? 'todo__dday--urgent'
                              : '',
                            item.status === 'done'
                              ? 'todo__dday--done'
                              : '',
                          ].join(' ')}
                        >
                          {item.status === 'done'
                            ? '완료'
                            : getDDay(item.due)}
                        </span>

                        {item.due && (
                          <span className="todo__due">
                            {formatDue(item.due)}
                          </span>
                        )}
                      </div>

                      {/* 원본 이메일 제목 */}
                      <p
                        className="todo__subject"
                        title={item.subject}
                      >
                        {item.subject}
                      </p>

                      {/* 상태 변경 드롭다운 */}
                      <select
                        className="todo__status-select"
                        aria-label={`${item.task} 상태 변경`}
                        value={item.status}
                        disabled={savingId !== null}

                        onChange={(e) =>
                          void changeStatus(
                            item.id,
                            e.target.value as ActionItemStatus,
                          )
                        }
                      >
                        {COLUMNS.map((c) => (
                          <option
                            key={c.status}
                            value={c.status}
                          >
                            {c.title}
                          </option>
                        ))}
                      </select>

                    </article>
                  );
                })}

              </section>
            );
          })}

        </div>
        {/* 칸반 보드 끝 */}

      </div>
      {/* 캘린더 + 칸반 보드 영역 끝 */}

    </div>
  );
}
