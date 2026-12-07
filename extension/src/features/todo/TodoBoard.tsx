
import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from '@/shared/api';
import {
  actionItemStatusStore,
  analysisCacheStore,
  dismissedActionItemsStore,
} from '@/shared/storage';

import type {
  ActionItem,
  ActionItemStatus,
} from '@/shared/types';

import { TodoCalendar } from './TodoCalendar';
import { AddTaskDialog } from './AddTaskDialog';
import { openSourceMessage } from './open-message';

import {
  manualTaskStore,
  getManualTasks,
  addManualTask,
  updateManualTask,
  deleteManualTask,
} from './manual-tasks';

import type {
  ManualTask,
  ManualTaskInput,
} from './manual-tasks';

import './todo.css';

// ========================================
// 상태 및 데이터 타입 정의
// ========================================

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
  /** 원본 메일을 주소로 바로 열 때 쓰는 Outlook 대화 id */
  conversationId?: string;
  manual?: true;
};

type SortOrder = 'due_asc' | 'due_desc';

type BoardView = 'board' | 'optional';

/** 메일 분석에서 "(선택) "을 붙여 준 선택 사항 */
const OPTIONAL_PREFIX = /^\(선택\)\s*/;

/**
 * 아직 손대지 않은 선택 사항. 캘린더·칸반 대신 '선택 사항' 탭에만 보인다.
 * 진행 중으로 옮기면 일반 할 일처럼 보드에 올라온다.
 */
function isOptionalItem(item: TodoItem): boolean {
  return !isManualTask(item) && item.status === 'not_started' && OPTIONAL_PREFIX.test(item.task);
}

function isManualTask(item: TodoItem): item is ManualTask {
  return item.manual === true;
}

// ========================================
// 날짜 및 D-day 관련 함수
// ========================================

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

function formatDueTime(due: string | null): string {
  if (!due) return '';

  const date = new Date(due);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 기한(시각까지)이 이미 지났는지. 기한이 없으면 지나지 않은 것으로 본다. */
function isPastDue(due: string | null, now: number): boolean {
  const time = getDueTime(due);
  return time !== null && time < now;
}

function getDueTime(due: string | null): number | null {
  if (!due) return null;

  const time = new Date(due).getTime();

  return Number.isNaN(time) ? null : time;
}

// ========================================
// To-Do Board 컴포넌트
// ========================================

export function TodoBoard() {
  const [items, setItems] = useState<TodoItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [sortOrder, setSortOrder] =
    useState<SortOrder>('due_asc');

  const [view, setView] = useState<BoardView>('board');

  const [draggedId, setDraggedId] =
    useState<string | null>(null);

  const [dragOverColumn, setDragOverColumn] =
    useState<ActionItemStatus | null>(null);

  const [savingId, setSavingId] =
    useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] =
    useState<string | null>(null);

  // 할 일 추가 및 수정 폼
  const [dialogOpen, setDialogOpen] = useState(false);

  const [editingTask, setEditingTask] =
    useState<ManualTask | undefined>(undefined);

  // 삭제 확인
  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  // 원본 이메일 열기
  const [openingMessageId, setOpeningMessageId] =
    useState<string | null>(null);

  const [sourceError, setSourceError] =
    useState<{ id: string; message: string } | null>(null);

  // 오래된 로딩 결과 무시
  const loadVersion = useRef(0);

  // 카드 DOM 참조
  const cardRefs = useRef(new Map<string, HTMLElement>());

  const isBusy =
    savingId !== null ||
    dialogOpen ||
    deletingId !== null ||
    openingMessageId !== null;

  // ========================================
  // 할 일 불러오기
  // ========================================

  const load = useCallback(async () => {
    const version = ++loadVersion.current;

    const [analysisResult, manualResult] =
      await Promise.allSettled([
        api.getAllAnalyses(),
        getManualTasks(),
      ]);

    if (version !== loadVersion.current) {
      return;
    }

    const errors: string[] = [];

    let aiTasks: TodoItem[] | undefined;
    let manualTasks: ManualTask[] | undefined;

    if (analysisResult.status === 'fulfilled') {
      aiTasks = analysisResult.value.flatMap((analysis) =>
        analysis.actionItems.map((item) => ({
          ...item,
          sender: analysis.sender,
          subject: analysis.subject,
          conversationId: analysis.conversationId,
        })),
      );
    } else {
      errors.push(
        `이메일 할 일: ${String(analysisResult.reason)}`,
      );
    }

    if (manualResult.status === 'fulfilled') {
      manualTasks = manualResult.value;
    } else {
      errors.push(
        `직접 추가한 할 일: ${String(manualResult.reason)}`,
      );
    }

    // 기한이 지난 할 일은 끝난 일로 보고 보드·캘린더에서 뺀다.
    const now = Date.now();

    setItems((previous) =>
      [
        ...(aiTasks ??
          previous.filter((item) => !isManualTask(item))),
        ...(manualTasks ??
          previous.filter(isManualTask)),
      ].filter((item) => !isPastDue(item.due, now)),
    );

    setError(
      errors.length > 0 ? errors.join(' / ') : null,
    );

    setLoading(false);
  }, []);

  // ========================================
  // 저장소 변경 감지
  // ========================================

  useEffect(() => {
    void load();

    const stopStatusWatch =
      actionItemStatusStore.watch(() => {
        void load();
      });

    const stopCacheWatch =
      analysisCacheStore.watch(() => {
        void load();
      });

    const stopManualWatch =
      manualTaskStore.watch(() => {
        void load();
      });

    const stopDismissWatch =
      dismissedActionItemsStore.watch(() => {
        void load();
      });

    return () => {
      ++loadVersion.current;

      stopStatusWatch();
      stopCacheWatch();
      stopManualWatch();
      stopDismissWatch();
    };
  }, [load]);

  // ========================================
  // 할 일 상태 변경
  // ========================================

  async function changeStatus(
    id: string,
    status: ActionItemStatus,
  ) {
    if (isBusy) return;

    const item = items.find((task) => task.id === id);

    if (!item || item.status === status) {
      return;
    }

    setSavingId(id);
    setError(null);

    try {
      if (isManualTask(item)) {
        await updateManualTask(id, { status });
      } else {
        await api.setActionItemStatus(id, status);
      }

      await load();
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setSavingId(null);
    }
  }

  // ========================================
  // 할 일 추가 및 수정
  // ========================================

  function openAddDialog() {
    setEditingTask(undefined);
    setDialogOpen(true);
  }

  function openEditDialog(task: ManualTask) {
    setEditingTask(task);
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingTask(undefined);
  }

  async function saveTask(input: ManualTaskInput) {
    setSavingId(editingTask?.id ?? 'new-task');

    try {
      if (editingTask) {
        await updateManualTask(editingTask.id, input);
      } else {
        await addManualTask(input);
      }

      await load();
    } finally {
      setSavingId(null);
    }
  }

  // ========================================
  // 할 일 삭제
  // 직접 추가한 할 일은 지우고, 메일에서 뽑은 할 일은 목록에서만 뺀다(메일은 그대로).
  // ========================================

  async function removeTask(id: string) {
    if (savingId !== null) return;

    const item = items.find((task) => task.id === id);

    if (!item) return;

    setSavingId(id);
    setError(null);

    try {
      if (isManualTask(item)) {
        await deleteManualTask(id);
      } else {
        await api.dismissActionItem(id);
      }

      setDeletingId(null);

      if (selectedItemId === id) {
        setSelectedItemId(null);
      }

      await load();
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setSavingId(null);
    }
  }

  // ========================================
  // 원본 이메일 열기
  // ========================================

  async function handleOpenMessage(item: TodoItem) {
    if (isBusy || isManualTask(item)) return;

    setSourceError(null);
    setOpeningMessageId(item.id);

    try {
      if (!item.sourceMessageId) {
        throw new Error('원본 이메일 ID가 없습니다.');
      }

      await openSourceMessage(item.sourceMessageId, {
        subject: item.subject,
        sender: item.sender,
        conversationId: item.conversationId,
      });
    } catch (e: unknown) {
      setSourceError({
        id: item.id,
        message: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setOpeningMessageId(null);
    }
  }

  // ========================================
  // 캘린더에서 카드 선택
  // ========================================

  function focusItem(id: string) {
    setSelectedItemId(id);

    const card = cardRefs.current.get(id);

    card?.focus({
      preventScroll: true,
    });

    card?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }

  // ========================================
  // 상태별 분류 및 마감일 정렬
  // ========================================

  const boardItems = items.filter((item) => !isOptionalItem(item));
  const optionalItems = items.filter(isOptionalItem).sort(compareDue);

  function compareDue(a: TodoItem, b: TodoItem) {
    const dateA = getDueTime(a.due);
    const dateB = getDueTime(b.due);
    if (dateA === null && dateB === null) return 0;
    if (dateA === null) return 1;
    if (dateB === null) return -1;
    return dateA - dateB;
  }

  function getColumnItems(status: ActionItemStatus) {
    return boardItems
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

  // ========================================
  // 선택 사항 목록
  // ========================================

  function renderOptionalList() {
    return (
      <section className="todo__optional" aria-label="선택 사항">
        <p className="todo__notice">
          메일에서 찾은 신청·모집 같은 선택 사항입니다. 하기로 했다면 진행 중으로 옮겨 보드에서 관리하세요.
        </p>

        {optionalItems.length === 0 && (
          <div className="todo__empty">선택 사항이 없습니다.</div>
        )}

        {optionalItems.map((item) => (
          <article
            key={item.id}
            className="todo__card todo__card--optional"
          >
            <p className="todo__task">
              {item.task.replace(OPTIONAL_PREFIX, '')}
            </p>

            <p className="todo__sender">{item.sender}</p>

            {item.due && (
              <div className="todo__deadline">
                <span className="todo__dday">{getDDay(item.due)}</span>
                <span className="todo__due">{formatDue(item.due)}</span>
              </div>
            )}

            {item.subject && (
              <p className="todo__subject" title={item.subject}>
                {item.subject}
              </p>
            )}

            {item.sourceMessageId && (
              <button
                type="button"
                className="todo__source-link"
                onClick={() => {
                  void handleOpenMessage(item);
                }}
                disabled={isBusy}
              >
                {openingMessageId === item.id ? '메일 여는 중...' : '원본 메일 열기 ↗'}
              </button>
            )}

            {sourceError?.id === item.id && (
              <p className="todo__error" role="alert">
                {sourceError.message}
              </p>
            )}

            <div className="todo__card-actions">
              <button
                type="button"
                className="todo__edit-button"
                onClick={() => void changeStatus(item.id, 'in_progress')}
                disabled={isBusy}
              >
                진행 중으로 옮기기
              </button>

              <button
                type="button"
                className="todo__delete-button"
                onClick={() => setDeletingId(item.id)}
                disabled={isBusy}
              >
                삭제
              </button>
            </div>

            {deletingId === item.id && (
              <div className="todo__delete-confirm">
                <p>이 선택 사항을 목록에서 지울까요? 원본 메일은 그대로 남습니다.</p>
                <div>
                  <button
                    type="button"
                    onClick={() => setDeletingId(null)}
                    disabled={savingId !== null}
                  >
                    취소
                  </button>
                  <button
                    type="button"
                    className="todo__delete-button"
                    onClick={() => void removeTask(item.id)}
                    disabled={savingId !== null}
                  >
                    삭제하기
                  </button>
                </div>
              </div>
            )}
          </article>
        ))}
      </section>
    );
  }

  // ========================================
  // 화면 렌더링
  // ========================================

  return (
    <div className="todo">

      {/* 상단 헤더 */}
      <header className="todo__header">
        <div>
          <h1 className="todo__heading">
            할 일 보드
          </h1>

          <p className="todo__subtitle">
            이메일에서 추출하거나 직접 추가한 할 일을 관리하세요.
          </p>
        </div>

        <div className="todo__header-actions">
          <button
            className="todo__refresh"
            onClick={() => void load()}
            type="button"
            disabled={isBusy}
          >
            새로고침
          </button>

          <button
            className="todo__primary-button"
            onClick={openAddDialog}
            type="button"
            disabled={isBusy}
          >
            + 추가
          </button>
        </div>
      </header>

      {/* 할 일 추가 및 수정 폼 */}
      {dialogOpen && (
        <AddTaskDialog
          key={editingTask?.id ?? 'new'}
          {...(editingTask ? { initialTask: editingTask } : {})}
          onSave={saveTask}
          onClose={closeDialog}
        />
      )}

      {/* 할 일 / 선택 사항 탭 */}
      <div className="todo__tabs" role="tablist" aria-label="할 일 보기">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'board'}
          className={`todo__tab ${view === 'board' ? 'todo__tab--active' : ''}`}
          onClick={() => setView('board')}
        >
          할 일 <span className="todo__tab-count">{boardItems.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'optional'}
          className={`todo__tab ${view === 'optional' ? 'todo__tab--active' : ''}`}
          onClick={() => setView('optional')}
        >
          선택 사항 <span className="todo__tab-count">{optionalItems.length}</span>
        </button>
      </div>

      {view === 'board' && (<>
      {/* 전체 할 일 현황 */}
      <div className="todo__summary">
        <div>
          <span>전체</span>
          <strong>{boardItems.length}</strong>
        </div>

        <div>
          <span>미완료</span>
          <strong>
            {boardItems.filter((item) => item.status !== 'done').length}
          </strong>
        </div>

        <div>
          <span>완료</span>
          <strong>
            {boardItems.filter((item) => item.status === 'done').length}
          </strong>
        </div>
      </div>

      {/* 정렬 옵션 */}
      <div className="todo__toolbar">
        <span>총 {boardItems.length}개의 할 일</span>

        <select
          aria-label="할 일 정렬"
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(e.target.value as SortOrder);
          }}
        >
          <option value="due_asc">
            기한 빠른 순
          </option>

          <option value="due_desc">
            기한 늦은 순
          </option>
        </select>
      </div>

      </>)}

      {/* 로딩 및 오류 메시지 */}
      {loading && (
        <p className="todo__notice">
          불러오는 중...
        </p>
      )}

      {error && (
        <p className="todo__error" role="alert">
          오류: {error}
        </p>
      )}

      {view === 'optional' && renderOptionalList()}

      {/* 캘린더 + 칸반 보드 */}
      {view === 'board' && (
      <div className="todo__workspace">

        {/* 캘린더 */}
        <TodoCalendar
          items={boardItems}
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
                  if (!draggedId || isBusy) return;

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

                {/* 빈 상태 */}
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

                  const manual = isManualTask(item);

                  return (
                    <article
                      key={item.id}
                      id={`todo-card-${item.id}`}
                      tabIndex={-1}

                      ref={(element) => {
                        if (element) {
                          cardRefs.current.set(item.id, element);
                        } else {
                          cardRefs.current.delete(item.id);
                        }
                      }}

                      className={[
                        'todo__card',
                        draggedId === item.id
                          ? 'todo__card--dragging'
                          : '',
                        selectedItemId === item.id
                          ? 'todo__card--selected'
                          : '',
                      ].join(' ')}

                      draggable={!isBusy}

                      onDragStart={(e) => {
                        if (isBusy) {
                          e.preventDefault();
                          return;
                        }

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

                      {/* 직접 추가 표시 */}
                      {manual && (
                        <span className="todo__manual-label">
                          직접 추가
                        </span>
                      )}

                      {/* 할 일 제목 */}
                      <p className="todo__task">
                        {item.task}
                      </p>

                      {/* 보낸 사람 */}
                      {!manual && (
                        <p className="todo__sender">
                          {item.sender}
                        </p>
                      )}

                      {/* 마감 기한 및 D-day */}
                      <div className="todo__deadline">
                        <span
                          className={[
                            'todo__dday',
                            urgent ? 'todo__dday--urgent' : '',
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

                      {/* 마감 시간 */}
                      {item.due && (
                        <p className="todo__due-time">
                          {formatDueTime(item.due)}
                        </p>
                      )}

                      {/* 원본 이메일 제목 */}
                      {!manual && item.subject && (
                        <p
                          className="todo__subject"
                          title={item.subject}
                        >
                          {item.subject}
                        </p>
                      )}

                      {/* 원본 이메일 열기 버튼 */}
                      {!manual && item.sourceMessageId && (
                        <button
                          type="button"
                          className="todo__source-link"
                          onClick={() => {
                            void handleOpenMessage(item);
                          }}
                          disabled={isBusy}
                          draggable={false}
                        >
                          {openingMessageId === item.id
                            ? '메일 여는 중...'
                            : '원본 메일 열기 ↗'}
                        </button>
                      )}

                      {/* 원본 이메일 열기 실패 안내 */}
                      {sourceError?.id === item.id && (
                        <p
                          className="todo__error"
                          role="alert"
                        >
                          {sourceError.message}
                        </p>
                      )}

                      {/* 상태 변경 드롭다운 */}
                      <select
                        className="todo__status-select"
                        aria-label={`${item.task} 상태 변경`}
                        value={item.status}
                        disabled={isBusy}

                        onChange={(e) => {
                          const status = e.target.value as ActionItemStatus;
                          void changeStatus(item.id, status);
                        }}
                      >
                        {COLUMNS.map((c) => (
                          <option key={c.status} value={c.status}>
                            {c.title}
                          </option>
                        ))}
                      </select>

                      {/* 수정(직접 추가한 할 일만) 및 삭제 */}
                      <div className="todo__card-actions">
                        {isManualTask(item) && (
                          <button
                            type="button"
                            className="todo__edit-button"
                            onClick={() => openEditDialog(item)}
                            disabled={isBusy}
                          >
                            수정
                          </button>
                        )}

                        <button
                          type="button"
                          className="todo__delete-button"
                          onClick={() => setDeletingId(item.id)}
                          disabled={isBusy}
                        >
                          삭제
                        </button>
                      </div>

                      {/* 삭제 확인 */}
                      {deletingId === item.id && (
                        <div className="todo__delete-confirm">

                          <p>
                            {isManualTask(item)
                              ? '이 할 일을 삭제할까요?'
                              : '이 할 일을 목록에서 지울까요? 원본 메일은 그대로 남습니다.'}
                          </p>

                          <div>
                            <button
                              type="button"
                              onClick={() => setDeletingId(null)}
                              disabled={savingId !== null}
                            >
                              취소
                            </button>

                            <button
                              type="button"
                              className="todo__delete-button"
                              onClick={() => void removeTask(item.id)}
                              disabled={savingId !== null}
                            >
                              삭제하기
                            </button>
                          </div>

                        </div>
                      )}

                    </article>
                  );
                })}

              </section>
            );
          })}

        </div>
        {/* 칸반 보드 끝 */}

      </div>
      )}
      {/* 캘린더 + 칸반 보드 끝 */}

    </div>
  );
}
