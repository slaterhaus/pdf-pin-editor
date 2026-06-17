import { render, screen, fireEvent } from '@testing-library/react';
import { ImageTypeSelector } from './ImageTypeSelector';
import { describe, it, expect, vi } from 'vitest';

describe('ImageTypeSelector', () => {
  it('renders the three filter buttons', () => {
    render(<ImageTypeSelector value="all" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'View all' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Still picture' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '360 picture' })).toBeInTheDocument();
  });

  it('marks the active filter with aria-pressed', () => {
    render(<ImageTypeSelector value="still" onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Still picture' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'View all' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('calls onChange with the selected filter', () => {
    const onChange = vi.fn();
    render(<ImageTypeSelector value="all" onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '360 picture' }));
    expect(onChange).toHaveBeenCalledWith('360');
  });
});
