import { setPdfWorkerSrc } from 'pdf-pin-editor';
import { createRoot } from 'react-dom/client';
import { App } from './App';

setPdfWorkerSrc(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString());

createRoot(document.getElementById('root')!).render(<App />);
