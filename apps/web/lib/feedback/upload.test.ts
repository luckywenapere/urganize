import { describe, expect, it } from 'vitest';
import { floatTo16 } from './upload';

describe('floatTo16', () => {
  it('maps the full range and clips anything past it', () => {
    const out = floatTo16(new Float32Array([0, 1, -1, 2, -2, 0.5]));
    expect(Array.from(out)).toEqual([0, 32767, -32768, 32767, -32768, 16383]);
  });
});
