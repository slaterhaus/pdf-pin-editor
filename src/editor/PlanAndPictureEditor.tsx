import type { ReactNode } from 'react';
import { useState } from 'react';
import styles from './editor.module.scss';
import { TabbedCarousel } from '../tabbed-carousel/TabbedCarousel';
import { PdfViewer } from '../pdf-viewer/PdfViewer';
import type { EditorMode, ImageItem, PageInfo, Pin, PinsByPage, TabType } from '../types';

export interface PlanAndPictureEditorProps {
  /** PDF source — a Blob, or a URL that pdfjs fetches directly */
  pdf: Blob | string;
  pages: PageInfo[];
  stillImages?: ImageItem[];
  images360?: ImageItem[];
  /** Seeds internal pin state on mount; later changes are ignored */
  initialPins?: PinsByPage;
  mode?: EditorMode;
  /** Carousel loading indicator */
  imagesLoading?: boolean;
  /** Custom pin renderer — receives the pin and current zoom */
  renderPin?: (pin: Pin, zoom: number) => ReactNode;
  onChange?: (event: { pins: PinsByPage }) => void;
  onPinAdd?: (pin: Pin) => void;
  onPinRemove?: (pin: Pin) => void;
  onPinClick?: (pin: Pin) => void;
}

export function PlanAndPictureEditor({
  pdf,
  pages,
  stillImages = [],
  images360 = [],
  initialPins = {},
  mode = 'view',
  imagesLoading = false,
  renderPin,
  onChange,
  onPinAdd,
  onPinRemove,
  onPinClick,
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

  // Merge selected carousel image into pin data so consumers can read it off the pin
  const pinData = currentImage
    ? { type: activeTab, imageUrl: currentImage.url, imageId: currentImage.id }
    : undefined;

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
        pinData={pinData}
        onPinAdd={handlePinAdd}
        onPinClick={onPinClick}
        renderPin={renderPin}
      />
    </div>
  );
}
