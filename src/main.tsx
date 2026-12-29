import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import './styles/tokens.css';
import './styles/app.css';
import { aiClient } from './ai/client.ts';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AiConnectProvider client={aiClient} locale="en">
      <App />
    </AiConnectProvider>
  </StrictMode>,
);
