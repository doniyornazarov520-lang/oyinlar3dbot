import { intro } from './intro';
import { translate } from './ui/i18n';
import { createRoot } from 'react-dom/client';
import { initPlatform } from './platform/platform';
import App from './ui/App';
import './ui/styles.css';

initPlatform();
createRoot(document.getElementById('root')!).render(<App />);
translate();
intro(new Promise((r) => addEventListener('mafia-ready', r, { once: true })));
