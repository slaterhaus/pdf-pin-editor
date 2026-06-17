import { useState } from 'react';
import styles from './editor.module.scss';
import { TabbedCarousel } from '../tabbed-carousel/TabbedCarousel';
import { PdfViewer } from '../pdf-viewer/PdfViewer';
import type {
  EditorMode, ImageItem, PageInfo, Pin, PinsByPage, Render360, TabType,
} from '../types';

export interface PlanAndPictureEditorProps {
  /** PDF source — a Blob, or a URL that pdfjs fetches directly */
  pdf: Blob | string;
  pages: PageInfo[];
  stillImages?: ImageItem[];
  images360?: ImageItem[];
  /** Seeds internal pin state on mount; later changes are ignored */
  initialPins?: PinsByPage;
  mode?: EditorMode;
  /** Renders 360° images in the pin modal; falls back to a plain <img> */
  render360?: Render360;
  /** Carousel loading indicator (e.g. while the consumer filters used images) */
  imagesLoading?: boolean;
  onChange?: (event: { pins: PinsByPage }) => void;
  onPinAdd?: (pin: Pin) => void;
  onPinRemove?: (pin: Pin) => void;
}

export function PlanAndPictureEditor({
  pdf,
  pages,
  stillImages = [],
  images360 = [],
  initialPins = {},
  mode = 'view',
  render360,
  imagesLoading = false,
  onChange,
  onPinAdd,
  onPinRemove,
}: PlanAndPictureEditorProps) {
  const [pins, setPins] = useState<PinsByPage>(initialPins);
  const [activeTab, setActiveTab] = useState<TabType>('still');
  const [currentImage, setCurrentImage] = useState<ImageItem | null>(null);

  const handlePinAdd = (pin: Pin) => {
    const next = { ...pins, [pin.page]: [...(pins[pin.page] ?? []), pin] };
    setPins(next);
    onPinAdd?.(pin);
    onChange?.({ pins: next });
  };

  const handlePinRemove = (pin: Pin) => {
    const next = { ...pins, [pin.page]: (pins[pin.page] ?? []).filter((p) => p.id !== pin.id) };
    setPins(next);
    onPinRemove?.(pin);
    onChange?.({ pins: next });
  };

  return (
    <div className={styles.editor}>
      {mode === 'edit' && (
        <TabbedCarousel
          stillImages={stillImages}
          images360={images360}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onSelect={setCurrentImage}
          loading={imagesLoading}
        />
      )}
      <PdfViewer
        pdf={pdf}
        pages={pages}
        pins={pins}
        mode={mode}
        currentImage={currentImage}
        activeTab={activeTab}
        render360={render360}
        onPinAdd={handlePinAdd}
        onPinRemove={handlePinRemove}
      />
    </div>
  );
}
