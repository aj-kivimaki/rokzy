import { startApp } from './bootstrap';
import './styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

void startApp(root);
