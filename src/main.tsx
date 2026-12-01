import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {fetchStorefrontSettings} from './services/dbService';

void fetchStorefrontSettings();

createRoot(document.getElementById('root')!).render(<App />);
