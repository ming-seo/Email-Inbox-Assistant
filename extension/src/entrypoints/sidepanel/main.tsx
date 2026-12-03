import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { PriorityInbox } from '@/features/priority/PriorityInbox';
import { TodoBoard } from '@/features/todo/TodoBoard';
import '@/shared/ui/tokens.css';
import '@/features/todo/todo.css';
import '@/features/priority/priority-inbox.css';
import './sidepanel.css';

const TABS = [
  { id: 'todo', label: '할 일 보드', render: () => <TodoBoard /> },
  { id: 'priority', label: '우선순위 편지함', render: () => <PriorityInbox /> },
] as const;

function SidePanel() {
  const [active, setActive] = useState<(typeof TABS)[number]['id']>('todo');

  return (
    <>
      <nav className="tabs" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active === tab.id}
            className={`tabs__tab${active === tab.id ? ' tabs__tab--active' : ''}`}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      {TABS.find((tab) => tab.id === active)?.render()}
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SidePanel />
  </React.StrictMode>,
);
