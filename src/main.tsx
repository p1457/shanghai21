import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App.tsx';
import './styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Hittade inget #root-element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
