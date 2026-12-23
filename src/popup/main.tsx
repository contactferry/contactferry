import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { IS_FULL_TAB } from './fullTab';
import { SettingsProvider } from './SettingsContext';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');

document.documentElement.classList.toggle('full-tab', IS_FULL_TAB);
createRoot(root).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
);
