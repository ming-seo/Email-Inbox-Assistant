import React from 'react';
import ReactDOM from 'react-dom/client';
import { TodoBoard } from '@/features/todo/TodoBoard';
import '@/shared/ui/tokens.css';
import '@/features/todo/todo.css';
import './sidepanel.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <TodoBoard />
  </React.StrictMode>,
);
