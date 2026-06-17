import { useEffect, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

let workerConfigured = false;

/**
 * Configure the pdfjs worker URL. Call once at app startup before rendering
 * any PDF component, e.g.:
 *   setPdfWorkerSrc(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString())
 */
export function setPdfWorkerSrc(src: string): void {
  pdfjs.GlobalWorkerOptions.workerSrc = src;
  workerConfigured = true;
}

function ensureWorker(): void {
  if (workerConfigured || pdfjs.GlobalWorkerOptions.workerSrc) return;
  // Worker must be configured by the consumer via setPdfWorkerSrc() or by their
  // bundler (e.g. Vite's new URL() pattern). Leaving it unset lets pdfjs throw
  // a descriptive error rather than silently bundling the worker inline here.
}

export interface UsePdfDocumentResult {
  document: PDFDocumentProxy | null;
  loading: boolean;
  error: string | null;
}

export function usePdfDocument(pdf: Blob | string | undefined): UsePdfDocumentResult {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!pdf) return;
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;

    const load = async () => {
      setLoading(true);
      setError(null);
      ensureWorker();
      try {
        const source =
          typeof pdf === 'string'
            ? { url: pdf }
            : { data: new Uint8Array(await pdf.arrayBuffer()) };
        loaded = await pdfjs.getDocument(source).promise;
        if (cancelled) {
          loaded.destroy();
          return;
        }
        setDocument(loaded);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
      loaded?.destroy();
      setDocument(null);
    };
  }, [pdf]);

  return { document, loading, error };
}
