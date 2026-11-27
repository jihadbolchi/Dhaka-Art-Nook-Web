import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {prefetchStorefrontSettings} from './services/storeService';

void prefetchStorefrontSettings();

createRoot(document.getElementById('root')!).render(<App />);
