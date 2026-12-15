import { createRoot } from 'react-dom/client';
import CM from './core/index.js';
import './data/index.js';
import './styles/style.css';
import App from './App.jsx';

document.title = CM.config.title;
createRoot(document.getElementById('root')).render(<App />);
