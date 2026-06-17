import { useEffect, useState } from 'react';
import * as pdfjs from 'pdfjs-dist';
import type { PDFDocumentProxy } from 'pdfjs-dist';

let workerConfigured = false;

/**
 * Escape hatch for bundlers that cannot resolve the automatic
 * `new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url)` reference.
 * Call once at app startup before rendering any PDF component.
 */
export function setPdfWorkerSrc(src: string): void {
  pdfjs.GlobalWorkerOptions.workerSrc = src;
  workerConfigured = true;
}

function ensureWorker(): void {
  if (workerConfigured || pdfjs.GlobalWorkerOptions.workerSrc) return;
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).toString();
    workerConfigured = true;
  } catch {
    // Leave unset; pdfjs will throw a descriptive error and the consumer
    // can call setPdfWorkerSrc() instead.
  }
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
