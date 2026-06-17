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

import { PlanAndPictureEditor } from './PlanAndPictureEditor';
import type { Pin, PinsByPage } from '../types';

const pages = [{ pageNumber: 1, pageName: 'Floor Plan' }];
const stills = [{ id: 'i1', url: 'https://x.com/i1.jpg' }];
const existingPin: Pin = { id: 'p1', x: 0.1, y: 0.1, page: 1, type: 'still', imageUrl: 'https://x.com/old.jpg' };
const initialPins: PinsByPage = { 1: [existingPin] };

function stubRect(canvas: HTMLElement) {
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
}

describe('PlanAndPictureEditor', () => {
  it('shows the carousel in edit mode and hides it in view mode', () => {
    const { rerender } = render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills} mode="edit" />,
    );
    expect(screen.getByRole('button', { name: 'Still pictures' })).toBeInTheDocument();
    rerender(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills} mode="view" />,
    );
    expect(screen.queryByRole('button', { name: 'Still pictures' })).not.toBeInTheDocument();
  });

  it('renders initial pins', async () => {
    render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} initialPins={initialPins} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
  });

  it('adds a pin on double-click and emits onChange and onPinAdd', async () => {
    const onChange = vi.fn();
    const onPinAdd = vi.fn();
    const { container } = render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills}
        mode="edit" onChange={onChange} onPinAdd={onPinAdd} />,
    );
    const canvas = container.querySelector('canvas')!;
    stubRect(canvas);
    fireEvent.doubleClick(canvas, { clientX: 400, clientY: 300 });
    expect(onPinAdd).toHaveBeenCalledWith(expect.objectContaining({ x: 0.5, y: 0.5, type: 'still' }));
    expect(onChange).toHaveBeenCalledWith({
      pins: { 1: [expect.objectContaining({ x: 0.5, y: 0.5 })] },
    });
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
  });

  it('removes a pin via the modal and emits onChange and onPinRemove', async () => {
    const onChange = vi.fn();
    const onPinRemove = vi.fn();
    render(
      <PlanAndPictureEditor pdf="https://x.com/doc.pdf" pages={pages} stillImages={stills}
        mode="edit" initialPins={initialPins} onChange={onChange} onPinRemove={onPinRemove} />,
    );
    await waitFor(() => expect(screen.getAllByTestId('pdf-pin')).toHaveLength(1));
    fireEvent.click(screen.getByTestId('pdf-pin'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Marker' }));
    expect(onPinRemove).toHaveBeenCalledWith(existingPin);
    expect(onChange).toHaveBeenCalledWith({ pins: { 1: [] } });
    await waitFor(() => expect(screen.queryAllByTestId('pdf-pin')).toHaveLength(0));
  });
});
