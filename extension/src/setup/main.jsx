import React from 'react';
import { createRoot } from 'react-dom/client';
// The legacy build also runs on older Chrome versions.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { askAI } from '../lib/ai';
import { pdfText } from '../lib/pdfText';
import '../styles.css';
import Setup from './Setup';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const deps = { askAI, readPdf: (bytes) => pdfText(bytes, pdfjs) };

createRoot(document.getElementById('root')).render(<Setup deps={deps} />);
