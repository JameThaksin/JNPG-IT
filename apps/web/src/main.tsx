import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/kanit/thai-400.css';
import '@fontsource/kanit/thai-600.css';
import '@fontsource/kanit/thai-800-italic.css';
import '@fontsource/kanit/thai-900-italic.css';
import '@fontsource/kanit/latin-400.css';
import '@fontsource/kanit/latin-600.css';
import '@fontsource/kanit/latin-800-italic.css';
import '@fontsource/kanit/latin-900-italic.css';
import './styles.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
