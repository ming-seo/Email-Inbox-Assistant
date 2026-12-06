
import { useState } from 'react';
import type { FormEvent } from 'react';
import type { ActionItemStatus } from '@/shared/types';
import type {
  ManualTask,
  ManualTaskInput,
} from './manual-tasks';

interface AddTaskDialogProps {
  initialTask?: ManualTask;
  onSave: (input: ManualTaskInput) => Promise<void>;
  onClose: () => void;
}

// 기존 마감일을 입력 폼에 맞게 변환
function formatInputDate(due: string | null) {
  if (!due) return '';

  const date = new Date(due);

  if (Number.isNaN(date.getTime())) return '';

  const pad = (n: number) =>
    String(n).padStart(2, '0');

  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())}T` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}`
  );
}

export function AddTaskDialog({
  initialTask,
  onSave,
  onClose,
}: AddTaskDialogProps) {
  const [task, setTask] = useState(
    initialTask?.task ?? '',
  );

  const [due, setDue] = useState(
    formatInputDate(initialTask?.due ?? null),
  );

  const [status, setStatus] =
    useState<ActionItemStatus>(
      initialTask?.status ?? 'not_started',
    );

  const [saving, setSaving] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  async function handleSubmit(
    e: FormEvent<HTMLFormElement>,
  ) {
    e.preventDefault();

    if (!task.trim() || saving) return;

    setSaving(true);
    setError(null);

    try {
      await onSave({
        task: task.trim(),
        due: due
          ? new Date(due).toISOString()
          : null,
        status,
      });

      onClose();
    } catch (e: unknown) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="todo-dialog"
      aria-labelledby="todo-dialog-title"
    >
      <div className="todo-dialog__header">

        <h2 id="todo-dialog-title">
          {initialTask
            ? '할 일 수정'
            : '새 할 일 추가'}
        </h2>

        <button
          type="button"
          className="todo-dialog__close"
          onClick={onClose}
          disabled={saving}
          aria-label="닫기"
        >
          ×
        </button>

      </div>

      <form
        className="todo-dialog__form"
        onSubmit={handleSubmit}
      >

        <label>
          할 일 제목 *
          <input
            autoFocus
            required
            maxLength={200}
            value={task}
            onChange={(e) =>
              setTask(e.target.value)
            }
            placeholder="할 일을 입력하세요"
            disabled={saving}
          />
        </label>

        <label>
          마감 날짜 및 시간

          <input
            type="datetime-local"
            value={due}
            onChange={(e) =>
              setDue(e.target.value)
            }
            disabled={saving}
          />

          <small>
            마감 기한이 없다면 비워 두세요.
          </small>
        </label>

        <label>
          진행 상태

          <select
            value={status}
            onChange={(e) =>
              setStatus(
                e.target.value as ActionItemStatus,
              )
            }
            disabled={saving}
          >
            <option value="not_started">
              시작 전
            </option>

            <option value="in_progress">
              진행 중
            </option>

            <option value="done">
              완료
            </option>
          </select>

        </label>

        {error && (
          <p
            className="todo__error"
            role="alert"
          >
            저장 실패: {error}
          </p>
        )}

        <div className="todo-dialog__actions">

          <button
            type="button"
            className="todo-dialog__cancel"
            onClick={onClose}
            disabled={saving}
          >
            취소
          </button>

          <button
            type="submit"
            className="todo__primary-button"
            disabled={!task.trim() || saving}
          >
            {saving
              ? '저장 중...'
              : initialTask
                ? '수정하기'
                : '추가하기'}
          </button>

        </div>

      </form>
    </section>
  );
}
