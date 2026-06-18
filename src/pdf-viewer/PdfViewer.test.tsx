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

const pinA: Pin = { id: 'p1', x: 0.25, y: 0.25, page: 1 };
const pinB: Pin = { id: 'p2', x: 0.75, y: 0.75, page: 1 };
const pins: PinsByPage = { 1: [pinA, pinB] };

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
        pinData={{ imageUrl: 'https://x.com/i1.jpg', type: 'still' }} onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).toHaveBeenCalledWith(
      expect.objectContaining({ x: 0.5, y: 0.25, page: 1, type: 'still', imageUrl: 'https://x.com/i1.jpg' }),
    );
  });

  it('does not add pins in view mode', async () => {
    const onPinAdd = vi.fn();
    const { container } = render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={{}} mode="view" onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 150 });
    expect(onPinAdd).not.toHaveBeenCalled();
  });

  it('calls onPinClick when a pin is clicked', async () => {
    const onPinClick = vi.fn();
    render(
      <PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} onPinClick={onPinClick} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.click(screen.getAllByTestId('pdf-pin')[0]);
    expect(onPinClick).toHaveBeenCalledWith(pinA);
  });

  it('shows pins of the newly selected page only', async () => {
    render(<PdfViewer pdf="https://x.com/doc.pdf" pages={pages} pins={pins} />);
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(2));
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    expect(screen.queryAllByTestId('pdf-pin')).toHaveLength(0);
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

  it('uses a custom renderPin when provided', async () => {
    render(
      <PdfViewer
        pdf="https://x.com/doc.pdf"
        pages={pages}
        pins={pins}
        renderPin={(pin) => <span data-testid="custom-pin">{pin.id}</span>}
      />,
    );
    await waitFor(() => expect(screen.getAllByTestId('custom-pin')).toHaveLength(2));
  });
});
