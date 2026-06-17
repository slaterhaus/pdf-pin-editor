import { render, screen, fireEvent } from '@testing-library/react';
import { PinModal } from './PinModal';
import type { Pin } from '../types';

const stillPin: Pin = { id: 'p1', x: 0.5, y: 0.5, page: 1, type: 'still', imageUrl: 'https://x.com/photos/kitchen.jpg' };
const pin360: Pin = { id: 'p2', x: 0.2, y: 0.2, page: 1, type: '360', imageUrl: 'https://x.com/photos/pano.jpg' };

const noop = () => {};

describe('PinModal', () => {
  it('shows the image filename as the title and renders a still image', () => {
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByText('kitchen.jpg')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', stillPin.imageUrl);
  });

  it('uses the render360 slot for 360 pins', () => {
    render(<PinModal pin={pin360} pins={[pin360]} mode="view"
      render360={(src) => <div data-testid="pano">{src}</div>}
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByTestId('pano')).toHaveTextContent(pin360.imageUrl);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('falls back to a plain img for 360 pins without render360', () => {
    render(<PinModal pin={pin360} pins={[pin360]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', pin360.imageUrl);
  });

  it('navigates between pins with the arrows, wrapping around', () => {
    const onNavigate = vi.fn();
    render(<PinModal pin={stillPin} pins={[stillPin, pin360]} mode="view"
      onClose={noop} onNavigate={onNavigate} onDelete={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onNavigate).toHaveBeenCalledWith(pin360);
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(onNavigate).toHaveBeenCalledWith(pin360);
  });

  it('hides arrows when there is a single pin', () => {
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={noop} />);
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
  });

  it('shows Delete Marker only in edit mode and calls onDelete', () => {
    const onDelete = vi.fn();
    const { rerender } = render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={noop} onNavigate={noop} onDelete={onDelete} />);
    expect(screen.queryByRole('button', { name: 'Delete Marker' })).not.toBeInTheDocument();
    rerender(<PinModal pin={stillPin} pins={[stillPin]} mode="edit"
      onClose={noop} onNavigate={noop} onDelete={onDelete} />);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onDelete).toHaveBeenCalledWith(stillPin);
  });

  it('closes via the close button and via backdrop click', () => {
    const onClose = vi.fn();
    render(<PinModal pin={stillPin} pins={[stillPin]} mode="view"
      onClose={onClose} onNavigate={noop} onDelete={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
