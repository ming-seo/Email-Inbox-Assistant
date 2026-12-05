
import { storage } from '#imports';
import type {
  ActionItem,
  ActionItemStatus,
} from '@/shared/types';

// 직접 추가한 할 일의 데이터 구조
export interface ManualTask extends ActionItem {
  manual: true;
  sender: string;
  subject: string;
}

// 추가 및 수정 폼에서 사용하는 데이터
export interface ManualTaskInput {
  task: string;
  due: string | null;
  status: ActionItemStatus;
}

// To-Do Board 전용 저장소
export const manualTaskStore =
  storage.defineItem<ManualTask[]>(
    'local:todoManualTasks',
    {
      fallback: [],
    },
  );

// 전체 할 일 불러오기
export async function getManualTasks() {
  return await manualTaskStore.getValue();
}

// 할 일 추가
export async function addManualTask(
  input: ManualTaskInput,
) {
  const tasks = await getManualTasks();

  const newTask: ManualTask = {
    id: `manual-${crypto.randomUUID()}`,
    task: input.task.trim(),
    due: input.due,
    status: input.status,
    sourceMessageId: '',
    sender: '직접 추가',
    subject: '',
    manual: true,
  };

  await manualTaskStore.setValue([
    ...tasks,
    newTask,
  ]);

  return newTask;
}

// 할 일 수정
export async function updateManualTask(
  id: string,
  input: Partial<ManualTaskInput>,
) {
  const tasks = await getManualTasks();

  const updated = tasks.map((task) =>
    task.id === id
      ? { ...task, ...input }
      : task,
  );

  await manualTaskStore.setValue(updated);
}

// 할 일 삭제
export async function deleteManualTask(
  id: string,
) {
  const tasks = await getManualTasks();

  await manualTaskStore.setValue(
    tasks.filter((task) => task.id !== id),
  );
}
