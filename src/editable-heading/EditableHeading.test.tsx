import { render, screen, fireEvent } from '@testing-library/react';
import { EditableHeading } from './EditableHeading';

describe('EditableHeading', () => {
  it('renders the value as a heading', () => {
    render(<EditableHeading value="My Plan" onChange={() => {}} editable />);
    expect(screen.getByRole('heading')).toHaveTextContent('My Plan');
  });

  it('is contenteditable only when editable', () => {
    const { rerender } = render(<EditableHeading value="My Plan" onChange={() => {}} editable />);
    expect(screen.getByRole('heading')).toHaveAttribute('contenteditable', 'true');
    rerender(<EditableHeading value="My Plan" onChange={() => {}} />);
    expect(screen.getByRole('heading')).toHaveAttribute('contenteditable', 'false');
  });

  it('commits the new name on blur', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = 'Renamed Plan';
    fireEvent.blur(heading);
    expect(onChange).toHaveBeenCalledWith('Renamed Plan');
  });

  it('commits on Enter without inserting a newline', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = 'Enter Name';
    fireEvent.keyDown(heading, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('Enter Name');
  });

  it('restores the previous name when cleared empty', () => {
    const onChange = vi.fn();
    render(<EditableHeading value="My Plan" onChange={onChange} editable />);
    const heading = screen.getByRole('heading');
    heading.textContent = '';
    fireEvent.blur(heading);
    expect(onChange).not.toHaveBeenCalled();
    expect(heading).toHaveTextContent('My Plan');
  });

  it('hides the edit icon when not editable', () => {
    const { container, rerender } = render(<EditableHeading value="P" onChange={() => {}} editable />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    rerender(<EditableHeading value="P" onChange={() => {}} />);
    expect(container.querySelector('svg')).not.toBeInTheDocument();
  });
});
