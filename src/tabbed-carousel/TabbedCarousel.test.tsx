import { render, screen, fireEvent } from '@testing-library/react';
import { TabbedCarousel } from './TabbedCarousel';
import type { ImageItem } from '../types';

const stills: ImageItem[] = [
  { id: 's1', url: 'https://example.com/s1.jpg' },
  { id: 's2', url: 'https://example.com/s2.jpg', thumbnailUrl: 'https://example.com/s2-thumb.jpg' },
];
const threeSixties: ImageItem[] = [{ id: 't1', url: 'https://example.com/t1.jpg' }];

describe('TabbedCarousel', () => {
  it('selects the first image of the active tab on mount', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    expect(onSelect).toHaveBeenCalledWith(stills[0]);
    expect(screen.getByRole('img')).toHaveAttribute('src', stills[0].url);
  });

  it('requests a tab change when the other tab is clicked', () => {
    const onTabChange = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={onTabChange} onSelect={() => {}} />,
    );
    fireEvent.click(screen.getByRole('button', { name: '360 pictures' }));
    expect(onTabChange).toHaveBeenCalledWith('360');
  });

  it('cycles with the arrows and prefers thumbnailUrl', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onSelect).toHaveBeenLastCalledWith(stills[1]);
    expect(screen.getByRole('img')).toHaveAttribute('src', stills[1].thumbnailUrl);
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onSelect).toHaveBeenLastCalledWith(stills[0]);
  });

  it('hides arrows for a single image', () => {
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="360"
        onTabChange={() => {}} onSelect={() => {}} />,
    );
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
  });

  it('shows a message when the active tab has no images', () => {
    const onSelect = vi.fn();
    render(
      <TabbedCarousel stillImages={[]} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={onSelect} />,
    );
    expect(screen.getByText('No images available for this category.')).toBeInTheDocument();
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows the spinner while loading', () => {
    render(
      <TabbedCarousel stillImages={stills} images360={threeSixties} activeTab="still"
        onTabChange={() => {}} onSelect={() => {}} loading />,
    );
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
