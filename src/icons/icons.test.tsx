import { render } from '@testing-library/react';
import { WatchIcon, MarkerPinIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';

describe('icons', () => {
  it.each([
    ['WatchIcon', WatchIcon],
    ['MarkerPinIcon', MarkerPinIcon],
    ['ChevronLeftIcon', ChevronLeftIcon],
    ['ChevronRightIcon', ChevronRightIcon],
  ])('%s renders an svg and forwards props', (_name, Icon) => {
    const { container } = render(<Icon data-testid="icon" style={{ fill: 'red' }} />);
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('data-testid', 'icon');
    expect(svg).toHaveStyle({ fill: 'red' });
  });
});
