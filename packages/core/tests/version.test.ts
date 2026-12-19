import { describe, it, expect } from 'vitest';
import { VERSION, CORE_NAME } from '../src/index.js';

describe('@valo-sens-lab/core', () => {
  it('exports VERSION', () => {
    expect(VERSION).toBe('0.0.0');
  });

  it('exports CORE_NAME', () => {
    expect(CORE_NAME).toBe('@valo-sens-lab/core');
  });
});
