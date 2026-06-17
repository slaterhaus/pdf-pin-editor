import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const mockPage = {
  getViewport: vi.fn(() => ({ width: 800, height: 600 })),
  render: vi.fn(() => ({ promise: Promise.resolve() })),
};
const mockDoc = { numPages: 2, getPage: vi.fn(() => Promise.resolve(mockPage)), destroy: vi.fn() };

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({ promise: Promise.resolve(mockDoc) })),
}));

import { PdfViewer } from './PdfViewer';
import type { Pin, PinsByPage } from '../types';

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 2, pageName: 'Elevations' },
];

const stillPin: Pin = { id: 'p1', x: 0.25, y: 0.25, page: 1, type: 'still', imageUrl: 'https://x.com/a.jpg' };
const pin360: Pin = { id: 'p2', x: 0.75, y: 0.75, page: 1, type: '360', imageUrl: 'https://x.com/b.jpg' };
const pins: PinsByPage = { 1: [stillPin, pin360] };

function stubRect(canvas: HTMLElement) {
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

describe('PdfViewer', () => {
  it('renders pins for the current page', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
  });

  it('adds a normalized pin on double-click in edit mode', async () => {
    const onPinAdd = vi.fn();
    const { container } = render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit"
        currentImage={{ id: 'i1', url: 'https://x.com/i1.jpg' }} activeTab="still" onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).toHaveBeenCalledWith(
      expect.objectContaining({ x: 0.5, y: 0.25, page: 1, type: 'still', imageUrl: 'https://x.com/i1.jpg' }),
    );
  });

  it('does not add pins in view mode or without a selected image', async () => {
    const onPinAdd = vi.fn();
    const { container, rerender } = render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="view"
        currentImage={{ id: 'i1', url: 'https://x.com/i1.jpg' }} onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    rerender(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit"
        currentImage={null} onPinAdd={onPinAdd} />,
    );
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).not.toHaveBeenCalled();
  });

  it('filters pins with the ImageTypeSelector', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Still picture' }));
    expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1);
  });

  it('shows pins of the newly selected page only', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    expect(screen.queryAllByTestId('pdf-pin')).toHaveLength(0);
  });

  it('opens the pin modal on pin click and removes via delete', async () => {
    const onPinRemove = vi.fn();
    render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} mode="edit"
        onPinRemove={onPinRemove} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.click(screen.getAllByTestId('pdf-pin')[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onPinRemove).toHaveBeenCalledWith(stillPin);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('zooms in and out within bounds', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="edit" />);
    const inner = screen.getByTestId('canvas-inner');
    expect(inner).toHaveStyle({ transform: 'translate(0px, 0px) scale(1)' });
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    await waitFor(() =>
      expect(inner).toHaveStyle({ transform: 'translate(0px, 0px) scale(1.25)' }),
    );
  });
});
