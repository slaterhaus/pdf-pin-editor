import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import styles from './pdf-viewer.module.scss';
import { usePdfDocument } from './usePdfDocument';
import { PdfPageSelect } from '../pdf-page-select/PdfPageSelect';
import { MarkerPinIcon } from '../icons/icons';
import { debounce } from '../utils/debounce';
import type { EditorMode, ImageItem, PageInfo, Pin, PinsByPage, TabType } from '../types';

const ZOOM_INCREMENT = 0.25;
const MIN_ZOOM = 0.75;
const MAX_ZOOM = 5;
const ZOOM_DEBOUNCE_MS = 60;

function newPinId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString();
}

export interface PdfViewerProps {
  /** PDF source — a Blob, or a URL that pdfjs fetches directly */
  pdf: Blob | string;
  /** Pages available in the page selector */
  pages: PageInfo[];
  pins: PinsByPage;
  mode?: EditorMode;
  /** Arbitrary data merged into new pins on double-click (edit mode) */
  pinData?: Record<string, unknown>;
  /** Called when the user double-clicks to place a pin */
  onPinAdd?: (pin: Pin) => void;
  /** Called when a pin is clicked */
  onPinClick?: (pin: Pin) => void;
  /** Custom pin renderer — receives the pin and current zoom; defaults to MarkerPinIcon */
  renderPin?: (pin: Pin, zoom: number) => ReactNode;
}

export function PdfViewer({
  pdf,
  pages,
  pins,
  mode = 'view',
  pinData,
  onPinAdd,
  onPinClick,
  renderPin,
}: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { document: pdfDocument } = usePdfDocument(pdf);
  const [pageNumber, setPageNumber] = useState(pages[0]?.pageNumber ?? 1);
  const [zoom, setZoom] = useState(mode === 'edit' ? 1 : 1.25);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const renderPage = useCallback(async () => {
    if (!pdfDocument) return;
    const page = await pdfDocument.getPage(pageNumber);
    const viewport = page.getViewport({ scale: zoom });
    const canvas = canvasRef.current;
    if (!canvas) return;
    const canvasContext = canvas.getContext('2d');
    if (!canvasContext) return;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext, viewport }).promise;
  }, [pdfDocument, pageNumber, zoom]);

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  const handlePageChange = (page: number) => {
    setPageNumber(page);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleCanvasDoubleClick = (e: MouseEvent) => {
    if (mode !== 'edit' || !canvasRef.current || !onPinAdd) return;
    const rect = canvasRef.current.getBoundingClientRect();
    onPinAdd({
      id: newPinId(),
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      page: pageNumber,
      ...pinData,
    });
  };

  const handleZoomIn = useMemo(
    () => debounce(() => setZoom((z) => Math.min(z + ZOOM_INCREMENT, MAX_ZOOM)), ZOOM_DEBOUNCE_MS),
    [],
  );
  const handleZoomOut = useMemo(
    () => debounce(() => setZoom((z) => Math.max(z - ZOOM_INCREMENT, MIN_ZOOM)), ZOOM_DEBOUNCE_MS),
    [],
  );

  const handleMouseDown = (e: MouseEvent) => {
    setIsPanning(true);
    setStartPan({ x: e.clientX, y: e.clientY });
  };
  const handleMouseMove = (e: MouseEvent) => {
    if (!isPanning) return;
    const dx = e.clientX - startPan.x;
    const dy = e.clientY - startPan.y;
    setStartPan({ x: e.clientX, y: e.clientY });
    setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
  };
  const handleMouseUp = () => setIsPanning(false);

  const visiblePins = pins[pageNumber] ?? [];

  const defaultRenderPin = (_pin: Pin, z: number) => (
    <MarkerPinIcon
      className={styles['pin--still']}
      style={{ transform: `translate(-50%, -100%) scale(${1 / z})` }}
    />
  );

  return (
    <div className={styles.container}>
      <div className={styles['group-container']}>
        <div className={styles['left-controls-container']}>
          <PdfPageSelect pageNumber={pageNumber} pages={pages} onPageChange={handlePageChange} />
        </div>
        <div className={styles['zoom-controls']}>
          <button type="button" aria-label="Zoom out" onClick={handleZoomOut} disabled={zoom === MIN_ZOOM}>
            -
          </button>
          <button type="button" aria-label="Zoom in" onClick={handleZoomIn} disabled={zoom === MAX_ZOOM}>
            +
          </button>
        </div>
        <section
          style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={styles['canvas-outer-container']}
        >
          <div
            data-testid="canvas-inner"
            style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
            className={styles['canvas-inner-container']}
          >
            <canvas
              ref={canvasRef}
              onDoubleClick={handleCanvasDoubleClick}
              style={{ width: '100%', height: '100%' }}
            />
            {visiblePins.map((pin) => (
              <div
                key={pin.id}
                data-testid="pdf-pin"
                className={styles.pin}
                style={{
                  position: 'absolute',
                  left: `${pin.x * 100}%`,
                  top: `${pin.y * 100}%`,
                }}
                onClick={() => onPinClick?.(pin)}
              >
                {renderPin ? renderPin(pin, zoom) : defaultRenderPin(pin, zoom)}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

// Keep re-exporting these for consumers who build their own pin renderers
export type { ImageItem, TabType };
