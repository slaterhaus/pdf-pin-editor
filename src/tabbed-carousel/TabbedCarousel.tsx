import { useEffect, useState } from 'react';
import styles from './tabbed-carousel.module.scss';
import { LoadingSpinner } from '../loading-spinner/LoadingSpinner';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/icons';
import type { ImageItem, TabType } from '../types';

export interface TabbedCarouselProps {
  stillImages: ImageItem[];
  images360: ImageItem[];
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onSelect: (image: ImageItem | null) => void;
  loading?: boolean;
}

export function TabbedCarousel({
  stillImages,
  images360,
  activeTab,
  onTabChange,
  onSelect,
  loading = false,
}: TabbedCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const images = activeTab === 'still' ? stillImages : images360;
  const current = images[currentIndex] ?? null;

  useEffect(() => {
    onSelect(current);
  }, [current, onSelect]);

  const handleTab = (tab: TabType) => {
    onTabChange(tab);
    setCurrentIndex(0);
  };

  const handleNext = () => setCurrentIndex((i) => (i + 1) % images.length);
  const handlePrev = () => setCurrentIndex((i) => (i - 1 + images.length) % images.length);

  if (loading) {
    return (
      <div className={styles['carousel-container']}>
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className={styles['carousel-container']}>
      <div className={styles.tabs}>
        <button type="button" className={activeTab === 'still' ? styles.active : ''} onClick={() => handleTab('still')}>
          Still pictures
        </button>
        <button type="button" className={activeTab === '360' ? styles.active : ''} onClick={() => handleTab('360')}>
          360 pictures
        </button>
      </div>
      {current && (
        <div className={styles['image-container']}>
          <img src={current.thumbnailUrl ?? current.url} alt={`${activeTab} ${currentIndex + 1}`} />
          {images.length > 1 && (
            <>
              <button type="button" aria-label="Previous image"
                className={`${styles.arrow} ${styles['left-arrow']}`} onClick={handlePrev}>
                <ChevronLeftIcon />
              </button>
              <button type="button" aria-label="Next image"
                className={`${styles.arrow} ${styles['right-arrow']}`} onClick={handleNext}>
                <ChevronRightIcon />
              </button>
            </>
          )}
        </div>
      )}
      {images.length === 0 && (
        <p className={styles['no-images-message']}>No images available for this category.</p>
      )}
    </div>
  );
}
