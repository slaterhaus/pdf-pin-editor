import { useEffect, useRef, useState } from 'react';
import {
  PlanAndPictureEditor, EditableHeading, usePdfDocument,
  MarkerPinIcon, WatchIcon,
  type ImageItem, type PageInfo, type Pin, type PinsByPage,
} from 'pdf-pin-editor';
import { PinModal } from './PinModal';

function svgImage(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${color}"/><stop offset="100%" stop-color="${color}99"/></linearGradient></defs><rect width="800" height="600" fill="url(#g)"/><text x="400" y="310" font-family="system-ui" font-size="36" font-weight="600" text-anchor="middle" fill="rgba(255,255,255,0.9)">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const stillImages: ImageItem[] = [
  { id: 's1', url: svgImage('Living Room', '#7c3aed') },
  { id: 's2', url: svgImage('Kitchen', '#2563eb') },
  { id: 's3', url: svgImage('Master Bedroom', '#0891b2') },
];
const images360: ImageItem[] = [
  { id: 't1', url: svgImage('Entry Panorama', '#059669') },
  { id: 't2', url: svgImage('Garden View', '#d97706') },
];

const SAMPLE_PAGES: PageInfo[] = [
  { pageNumber: 1, pageName: 'Ground Floor' },
  { pageNumber: 2, pageName: 'First Floor' },
];

export function App() {
  const [planName, setPlanName] = useState('Riverside House — Site Plan');
  const [pins, setPins] = useState<PinsByPage>({});
  const [pdf, setPdf] = useState<string | Blob>('/sample.pdf');
  const [pages, setPages] = useState<PageInfo[]>(SAMPLE_PAGES);
  const [selectedPin, setSelectedPin] = useState<Pin | null>(null);
  const [allVisiblePins, setAllVisiblePins] = useState<Pin[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { document: pdfDoc } = usePdfDocument(pdf);

  useEffect(() => {
    if (!pdfDoc) return;
    const count = pdfDoc.numPages;
    setPages(
      Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, pageName: `Page ${i + 1}` })),
    );
  }, [pdfDoc]);

  const totalPins = Object.values(pins).reduce((n, arr) => n + arr.length, 0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdf(file);
    setPins({});
    setSelectedPin(null);
    setPages([{ pageNumber: 1, pageName: 'Page 1' }]);
  };

  const handlePinClick = (pin: Pin, visiblePins: Pin[]) => {
    setSelectedPin(pin);
    setAllVisiblePins(visiblePins);
  };

  const handlePinRemove = (pin: Pin) => {
    setPins((prev) => ({
      ...prev,
      [pin.page]: (prev[pin.page] ?? []).filter((p) => p.id !== pin.id),
    }));
    setSelectedPin(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Top bar */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 1.5rem', height: '52px', borderBottom: '1px solid #1e2430',
        background: '#0a0d14', flexShrink: 0, gap: '1rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexShrink: 0 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
            <circle cx="10" cy="14" r="2"/>
            <path d="M14 18l-2-2"/>
          </svg>
          <span style={{ fontWeight: 600, fontSize: '14px', color: '#f1f5f9', letterSpacing: '-0.01em' }}>
            pdf-pin-editor
          </span>
          <span style={{
            fontSize: '10px', fontWeight: 700, padding: '2px 6px',
            background: '#7c3aed22', color: '#a78bfa', borderRadius: '99px',
            border: '1px solid #7c3aed44', letterSpacing: '0.06em',
          }}>PLAYGROUND</span>
        </div>

        {/* File loader */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, maxWidth: '380px' }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            style={{ display: 'none' }}
            id="pdf-file-input"
          />
          <label
            htmlFor="pdf-file-input"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
              padding: '5px 12px', borderRadius: '7px', cursor: 'pointer',
              fontSize: '12px', fontWeight: 500, color: '#94a3b8',
              background: '#1e2430', border: '1px solid #2d3748',
              transition: 'background 0.15s, color 0.15s', whiteSpace: 'nowrap',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            Load PDF
          </label>
          <span style={{ fontSize: '12px', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {pdf instanceof Blob ? (pdf as File).name ?? 'custom.pdf' : 'sample.pdf (built-in)'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '12px', color: '#475569', flexShrink: 0 }}>
          {totalPins > 0 && (
            <span style={{ color: '#94a3b8' }}>
              <span style={{ color: '#7c3aed', fontWeight: 600 }}>{totalPins}</span> pin{totalPins !== 1 ? 's' : ''}
            </span>
          )}
          <span>Double-click PDF to place a pin</span>
        </div>
      </header>

      {/* Main content */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>
        {/* Editor area */}
        <main style={{ flex: 1, padding: '1.5rem', overflow: 'auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <EditableHeading value={planName} onChange={setPlanName} editable />
          <PlanAndPictureEditor
            pdf={pdf}
            pages={pages}
            stillImages={stillImages}
            images360={images360}
            mode="edit"
            onChange={({ pins: p }) => setPins(p)}
            onPinClick={(pin) => {
              const page = pin.page as number;
              handlePinClick(pin, pins[page] ?? []);
            }}
            renderPin={(pin, zoom) => {
              const Icon = pin.type === '360' ? WatchIcon : MarkerPinIcon;
              const isSelected = pin.id === selectedPin?.id;
              const color = pin.type === '360' ? '#ea580c' : '#7c3aed';
              const scale = isSelected ? 1.25 / zoom : 1 / zoom;
              const size = pin.type === '360' ? { width: 32, height: 18 } : { width: 28, height: 28 };
              return (
                <Icon
                  {...size}
                  style={{
                    transform: `translate(-50%, -100%) scale(${scale})`,
                    cursor: 'pointer',
                    color,
                    filter: isSelected
                      ? 'drop-shadow(0 0 5px rgba(255,255,255,0.95)) drop-shadow(0 2px 8px rgba(0,0,0,0.45))'
                      : `drop-shadow(0 2px 4px ${color}80)`,
                  }}
                />
              );
            }}
          />
          {selectedPin && (
            <PinModal
              pin={selectedPin}
              pins={allVisiblePins}
              mode="edit"
              render360={(src) => (
                <img src={src} alt="360 view" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
              onClose={() => setSelectedPin(null)}
              onNavigate={setSelectedPin}
              onDelete={handlePinRemove}
            />
          )}
        </main>

        {/* State sidebar */}
        <aside style={{
          width: '260px', flexShrink: 0, borderLeft: '1px solid #1e2430',
          background: '#0a0d14', display: 'flex', flexDirection: 'column',
          overflow: 'hidden', minWidth: 0,
        }}>
          <div style={{
            padding: '0.75rem 1rem', borderBottom: '1px solid #1e2430',
            flexShrink: 0,
          }}>
            <span style={{ fontSize: '10px', fontWeight: 700, color: '#334155', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
              Live State
            </span>
          </div>
          <pre style={{
            flex: 1, margin: 0, padding: '0.875rem 1rem',
            fontSize: '11px', lineHeight: 1.65,
            color: '#7dd3fc', overflow: 'auto',
            fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            wordBreak: 'break-all', whiteSpace: 'pre-wrap',
          }}>
            {JSON.stringify({ planName, pins }, null, 2)}
          </pre>
        </aside>
      </div>
    </div>
  );
}
