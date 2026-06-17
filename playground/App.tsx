import { useState } from 'react';
import {
  PlanAndPictureEditor, EditableHeading,
  type ImageItem, type PinsByPage,
} from 'pdf-pin-editor';

function svgImage(label: string, color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${color}"/><text x="200" y="160" font-size="32" text-anchor="middle" fill="white">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const stillImages: ImageItem[] = [
  { id: 's1', url: svgImage('Still 1', '#7c3aed') },
  { id: 's2', url: svgImage('Still 2', '#2563eb') },
];
const images360: ImageItem[] = [{ id: 't1', url: svgImage('360 Pano', '#059669') }];

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 2, pageName: 'Elevations' },
];

export function App() {
  const [planName, setPlanName] = useState('Untitled Plan');
  const [lastChange, setLastChange] = useState<PinsByPage>({});

  return (
    <div>
      <EditableHeading value={planName} onChange={setPlanName} editable />
      <p>Double-click the PDF to drop a pin with the selected carousel image. Click a pin to view/delete it.</p>
      <PlanAndPictureEditor
        pdf="/sample.pdf"
        pages={pages}
        stillImages={stillImages}
        images360={images360}
        mode="edit"
        render360={(src) => (
          <img src={src} alt="360 placeholder" style={{ width: '100%', filter: 'saturate(2)' }} />
        )}
        onChange={({ pins }) => setLastChange(pins)}
      />
      <pre style={{ background: '#fff', padding: '1rem', overflow: 'auto' }}>
        {JSON.stringify({ planName, pins: lastChange }, null, 2)}
      </pre>
    </div>
  );
}
