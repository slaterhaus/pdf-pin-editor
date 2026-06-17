import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import styles from './pdf-viewer.module.scss';
import { usePdfDocument } from './usePdfDocument';
import { PdfPageSelect } from '../pdf-page-select/PdfPageSelect';
import { ImageTypeSelector } from '../image-type-selector/ImageTypeSelector';
import { PinModal } from '../pin-modal/PinModal';
import { MarkerPinIcon, WatchIcon } from '../icons/icons';
import { debounce } from '../utils/debounce';
import type {
  EditorMode, ImageItem, PageInfo, Pin, PinFilter, PinsByPage, Render360, TabType,
} from '../types';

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
  /** Image used for new pins on double-click (edit mode) */
  currentImage?: ImageItem | null;
  /** Type assigned to newly added pins */
  activeTab?: TabType;
  render360?: Render360;
  onPinAdd?: (pin: Pin) => void;
  onPinRemove?: (pin: Pin) => void;
}

export function PdfViewer({
  pdf,
  pages,
  pins,
  mode = 'view',
  currentImage = null,
  activeTab = 'still',
  render360,
  onPinAdd,
  onPinRemove,
}: PdfViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { document: pdfDocument } = usePdfDocument(pdf);
  const [pageNumber, setPageNumber] = useState(pages[0]?.pageNumber ?? 1);
  const [zoom, setZoom] = useState(mode === 'edit' ? 1 : 1.25);
  const [pinFilter, setPinFilter] = useState<PinFilter>('all');
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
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
    if (!canvasContext) return; // jsdom / unsupported environments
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
    if (mode !== 'edit' || !currentImage || !canvasRef.current || !onPinAdd) return;
    const rect = canvasRef.current.getBoundingClientRect();
    onPinAdd({
      id: newPinId(),
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      page: pageNumber,
      type: activeTab,
      imageUrl: currentImage.url,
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

  const handleDelete = (pin: Pin) => {
    onPinRemove?.(pin);
    setSelectedPin(null);
  };

  const visiblePins = (pins[pageNumber] ?? []).filter(
    (pin) => pinFilter === 'all' || pin.type === pinFilter,
  );

  useEffect(() => {
    if (selectedPin && !visiblePins.some((p) => p.id === selectedPin.id)) {
      setSelectedPin(null);
    }
  }, [visiblePins, selectedPin]);

  return (
    <div className={styles.container}>
      <div className={styles['group-container']}>
        <div className={styles['left-controls-container']}>
          <PdfPageSelect pageNumber={pageNumber} pages={pages} onPageChange={handlePageChange} />
          <ImageTypeSelector value={pinFilter} onChange={setPinFilter} />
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
            {visiblePins.map((pin) => {
              const Icon = pin.type === '360' ? WatchIcon : MarkerPinIcon;
              return (
                <Icon
                  data-testid="pdf-pin"
                  className={styles.pin}
                  key={pin.id}
                  style={{
                    position: 'absolute',
                    left: `${pin.x * 100}%`,
                    top: `${pin.y * 100}%`,
                    width: '12px',
                    height: '12px',
                    fill: pin.type === '360' ? 'blue' : 'red',
                    borderRadius: '50%',
                    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                    cursor: 'pointer',
                    boxShadow:
                      pin.id === selectedPin?.id ? '0 0 10px 5px rgba(255, 0, 0, 0.8)' : 'none',
                  }}
                  onClick={() => setSelectedPin(pin)}
                />
              );
            })}
          </div>
        </section>

        {selectedPin && (
          <PinModal
            pin={selectedPin}
            pins={visiblePins}
            mode={mode}
            render360={render360}
            onClose={() => setSelectedPin(null)}
            onNavigate={setSelectedPin}
            onDelete={handleDelete}
          />
        )}
      </div>
    </div>
  );
}
