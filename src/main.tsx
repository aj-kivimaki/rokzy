import { startApp } from './bootstrap';
import { migrateSavedLanguageToCookie } from './utils/languagePreference';
import './styles/global.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// Runs on every page (all share this entry). Netlify redirects `/` before this can run,
// so a choice saved only in localStorage reaches the server redirect from the next visit.
migrateSavedLanguageToCookie();
void startApp(root);
