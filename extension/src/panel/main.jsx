import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles.css';
import Panel from './Panel';

const tabId = Number(new URLSearchParams(window.location.search).get('tab'));
createRoot(document.getElementById('root')).render(<Panel tabId={tabId} />);
