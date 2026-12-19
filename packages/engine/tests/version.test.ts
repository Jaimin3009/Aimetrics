import { describe, it, expect } from 'vitest';
import { VERSION, ENGINE_NAME } from '../src/index.js';

describe('@valo-sens-lab/engine', () => {
  it('exports VERSION', () => {
    expect(VERSION).toBe('0.0.0');
  });

  it('exports ENGINE_NAME', () => {
    expect(ENGINE_NAME).toBe('@valo-sens-lab/engine');
  });
});
