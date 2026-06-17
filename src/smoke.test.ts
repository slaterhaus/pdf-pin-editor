import * as api from './index';

describe('public API', () => {
  it('exports all documented components and hooks', () => {
    expect(api.PlanAndPictureEditor).toBeTypeOf('function');
    expect(api.PdfViewer).toBeTypeOf('function');
    expect(api.TabbedCarousel).toBeTypeOf('function');
    expect(api.PinModal).toBeTypeOf('function');
    expect(api.EditableHeading).toBeTypeOf('function');
    expect(api.ImageTypeSelector).toBeTypeOf('function');
    expect(api.PdfPageSelect).toBeTypeOf('function');
    expect(api.LoadingSpinner).toBeTypeOf('function');
    expect(api.usePdfDocument).toBeTypeOf('function');
    expect(api.setPdfWorkerSrc).toBeTypeOf('function');
  });
});
