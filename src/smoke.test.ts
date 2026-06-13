import { VERSION } from './index';

describe('smoke', () => {
  it('runs the test toolchain', () => {
    expect(VERSION).toBe('0.1.0');
  });
});
