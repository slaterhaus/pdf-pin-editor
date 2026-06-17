import { renderHook, waitFor } from '@testing-library/react';

const destroy = vi.fn();
const mockDoc = { numPages: 2, getPage: vi.fn(), destroy };
const getDocument = vi.fn(() => ({ promise: Promise.resolve(mockDoc) }));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: (...args: unknown[]) => getDocument(...args),
}));

import { usePdfDocument } from './usePdfDocument';

describe('usePdfDocument', () => {
  beforeEach(() => {
    getDocument.mockClear();
    destroy.mockClear();
  });

  it('loads from a URL string', async () => {
    const { result } = renderHook(() => usePdfDocument('https://example.com/a.pdf'));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    expect(getDocument).toHaveBeenCalledWith({ url: 'https://example.com/a.pdf' });
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('loads from a Blob', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' });
    const { result } = renderHook(() => usePdfDocument(blob));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    expect(getDocument).toHaveBeenCalledWith({ data: expect.any(Uint8Array) });
  });

  it('destroys the document on unmount', async () => {
    const { result, unmount } = renderHook(() => usePdfDocument('https://example.com/a.pdf'));
    await waitFor(() => expect(result.current.document).toBe(mockDoc));
    unmount();
    expect(destroy).toHaveBeenCalled();
  });

  it('reports errors', async () => {
    getDocument.mockReturnValueOnce({ promise: Promise.reject(new Error('boom')) });
    const { result } = renderHook(() => usePdfDocument('https://example.com/bad.pdf'));
    await waitFor(() => expect(result.current.error).toBe('boom'));
    expect(result.current.document).toBeNull();
  });
});
