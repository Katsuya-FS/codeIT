import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';
import './ui-polish.css';
import './appearance.css';
import './landing.css';
import './interactions.css';
import './styles/glass.css';
import './styles/shell.css';
import './styles/loading.css';
import './styles/welcome.css';
import './styles/learning-filters.css';
import './dashboard/dashboard.css';
import './profile/profile.css';
import './profile/badges.css';
import './learning/fundamentals.css';
import './learning/journey.css';
import './learning/studio.css';
import './learning/college.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>,
);
