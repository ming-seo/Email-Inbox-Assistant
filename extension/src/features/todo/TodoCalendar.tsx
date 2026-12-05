
import { useState } from 'react';
import type { ActionItem } from '@/shared/types';
import './calendar.css';

interface TodoCalendarProps {
  items: ActionItem[];
  onItemClick?: (id: string) => void;
}

const WEEKDAYS = [
  '일', '월', '화', '수', '목', '금', '토',
];

// 날짜를 YYYY-MM-DD 형식으로 변환
function getDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function TodoCalendar({
  items,
  onItemClick,
}: TodoCalendarProps) {

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();

    return new Date(
      now.getFullYear(),
      now.getMonth(),
      1,
    );
  });

  const [showTasks, setShowTasks] = useState(true);

  const today = new Date();
  const todayKey = getDateKey(today);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  // 이번 달 1일의 요일
  const firstDay = new Date(year, month, 1).getDay();

  // 이번 달의 마지막 날짜
  const daysInMonth = new Date(
    year,
    month + 1,
    0,
  ).getDate();

  // 캘린더에 필요한 전체 칸의 개수
  const totalCells =
    Math.ceil((firstDay + daysInMonth) / 7) * 7;

  // 이전 달과 다음 달 날짜도 포함하여 생성
  const dates = Array.from(
    { length: totalCells },
    (_, index) =>
      new Date(year, month, index - firstDay + 1),
  );

  // 할 일을 마감 날짜별로 분류
  const tasksByDate = new Map<string, ActionItem[]>();

  for (const item of items) {
    if (!item.due) continue;

    const dueDate = new Date(item.due);

    if (Number.isNaN(dueDate.getTime())) continue;

    const key = getDateKey(dueDate);

    const existing = tasksByDate.get(key) ?? [];

    existing.push(item);

    tasksByDate.set(key, existing);
  }

  // 같은 날짜의 할 일은 마감 시간순으로 정렬
  for (const tasks of tasksByDate.values()) {
    tasks.sort(
      (a, b) =>
        new Date(a.due!).getTime() -
        new Date(b.due!).getTime(),
    );
  }

  // 이전 달 / 다음 달
  function moveMonth(offset: number) {
    setCurrentMonth(
      (previous) =>
        new Date(
          previous.getFullYear(),
          previous.getMonth() + offset,
          1,
        ),
    );
  }

  // 오늘이 포함된 달로 이동
  function goToToday() {
    const now = new Date();

    setCurrentMonth(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        1,
      ),
    );
  }

  return (
    <section className="todo-calendar">

      {/* 캘린더 상단 */}
      <header className="todo-calendar__header">

        <div className="todo-calendar__navigation">

          <button
            type="button"
            onClick={goToToday}
          >
            오늘
          </button>

          <button
            type="button"
            aria-label="이전 달"
            onClick={() => moveMonth(-1)}
          >
            ‹
          </button>

          <button
            type="button"
            aria-label="다음 달"
            onClick={() => moveMonth(1)}
          >
            ›
          </button>

          <h2 className="todo-calendar__month">
            {year}년 {month + 1}월
          </h2>

        </div>

        <label className="todo-calendar__toggle">
          <input
            type="checkbox"
            checked={showTasks}
            onChange={(e) =>
              setShowTasks(e.target.checked)
            }
          />
          할 일 표시
        </label>

      </header>

      {/* 상태별 색상 안내 */}
      <div className="todo-calendar__legend">

        <span>
          <i className="todo-calendar__dot--not_started" />
          시작 전
        </span>

        <span>
          <i className="todo-calendar__dot--in_progress" />
          진행 중
        </span>

        <span>
          <i className="todo-calendar__dot--done" />
          완료
        </span>

      </div>

      <div className="todo-calendar__scroll">

        {/* 요일 및 날짜 영역 */}
        <div className="todo-calendar__grid">

          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="todo-calendar__weekday"
            >
              {day}
            </div>
          ))}

          {dates.map((date) => {

            const key = getDateKey(date);

            const isToday = key === todayKey;

            const isOtherMonth =
              date.getMonth() !== month;

            const dayTasks =
              tasksByDate.get(key) ?? [];

            return (
              <div
                key={key}
                className={[
                  'todo-calendar__cell',
                  isToday
                    ? 'todo-calendar__cell--today'
                    : '',
                  isOtherMonth
                    ? 'todo-calendar__cell--other'
                    : '',
                ].join(' ')}
              >

                <div className="todo-calendar__date">
                  {date.getDate()}
                </div>

                {showTasks && (
                  <div className="todo-calendar__tasks">

                    {dayTasks.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={[
                          'todo-calendar__chip',
                          `todo-calendar__chip--${item.status}`,
                        ].join(' ')}
                        title={item.task}
                        onClick={() =>
                          onItemClick?.(item.id)
                        }
                      >
                        {item.task}
                      </button>
                    ))}

                  </div>
                )}

              </div>
            );
          })}

        </div>

      </div>

    </section>
  );
}
