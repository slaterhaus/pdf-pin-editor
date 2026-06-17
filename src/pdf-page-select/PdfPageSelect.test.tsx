import { render, screen, fireEvent } from '@testing-library/react';
import { PdfPageSelect } from './PdfPageSelect';

const pages = [
  { pageNumber: 1, pageName: 'Floor Plan' },
  { pageNumber: 3, pageName: 'Elevations' },
];

describe('PdfPageSelect', () => {
  it('renders an option per page using pageName', () => {
    render(<PdfPageSelect pageNumber={1} pages={pages} onPageChange={() => {}} />);
    expect(screen.getByRole('option', { name: 'Floor Plan' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Elevations' })).toBeInTheDocument();
  });

  it('falls back to "Page N" when pageName is missing', () => {
    render(<PdfPageSelect pageNumber={2} pages={[{ pageNumber: 2 }]} onPageChange={() => {}} />);
    expect(screen.getByRole('option', { name: 'Page 2' })).toBeInTheDocument();
  });

  it('calls onPageChange with a number', () => {
    const onPageChange = vi.fn();
    render(<PdfPageSelect pageNumber={1} pages={pages} onPageChange={onPageChange} />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '3' } });
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
