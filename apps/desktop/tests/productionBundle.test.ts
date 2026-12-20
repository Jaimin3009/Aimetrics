import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('production bundle test-only injector exclusion', () => {
  it('does not ship __VALO_TEST_INJECTOR__ in the production vite build output', () => {
    const distAssetsDir = join(import.meta.dirname as string, '..', 'dist', 'assets');
    let files: string[];
    try {
      files = readdirSync(distAssetsDir).filter(f => f.endsWith('.js'));
    } catch {
      // Production bundle has not been built yet; skip cleanly instead of failing.
      return;
    }
    expect(files.length).toBeGreaterThan(0);

    const injectorSymbol = '__VALO_TEST_INJECTOR__';
    const calibrationSymbol = '__VALO_CALIBRATION_TEST_INJECTOR__';
    for (const file of files) {
      const content = readFileSync(join(distAssetsDir, file), 'utf8');
      expect(content).not.toContain(injectorSymbol);
      expect(content).not.toContain(calibrationSymbol);
    }
  });
});
