import { test, expect } from '@playwright/test';
import { TRAINING_MODE_IDS, type SessionEngineState } from '@valo-sens-lab/engine';

interface TestControls {
  tick(tMs: number): void;
  getState(tMs: number): SessionEngineState;
  aimAtAndShoot(tMs: number, yawDeg: number, pitchDeg: number): void;
}

for (const mode of TRAINING_MODE_IDS) {
  test(mode + ' launches, completes and persists via the menu', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const skip = page.getByTestId('onboarding-skip');
    if (await skip.isVisible()) await skip.click();
    await page.getByTestId('nav-training').click();
    const last = page.getByTestId('last-result-' + mode);
    await expect(last).toHaveText('Unavailable');
    await page.getByTestId('start-' + mode).click();
    await page.getByTestId('btn-start-' + mode).click();
    await expect(page.getByTestId('arena-hud')).toBeVisible({ timeout: 12000 });
    if (mode === 'valorant-practice')
      await expect(
        page.getByText(/simulated practice, not an official valorant mode/i)
      ).toBeVisible();
    // Use only the already running engine. Creating a new test engine would mask menu wiring bugs.
    const result = await page.evaluate(id => {
      const controls = (window as unknown as { __VALO_TEST_INJECTOR__: TestControls })
        .__VALO_TEST_INJECTOR__;
      let t = performance.now();
      let state = controls.getState(t);
      for (let i = 0; i < 3100 && state.phase === 'running'; i++) {
        const target = state.activeTargets.find(item => item.variant !== 'decoy');
        if (
          target &&
          id !== 'crosshair-stability' &&
          id !== 'tracking' &&
          (i < 50 || id === 'reflex')
        ) {
          controls.aimAtAndShoot(t, target.yawDeg, target.pitchDeg);
        }
        t += 100;
        controls.tick(t);
        state = controls.getState(t);
      }
      return { phase: state.phase, score: state.score };
    }, mode);
    expect(result.phase).toBe('finished');
    await expect(page.getByTestId('results-save-status')).toContainText('Session saved');
    await expect(page.getByTestId('results-score')).toHaveText(String(result.score));
    if (mode === 'crosshair-stability') {
      const plot = page.getByTestId('results-stability-trajectory');
      const canvas = plot.locator('canvas');
      await expect(canvas).toHaveAccessibleName(/Hold 1,/);
      await plot.getByRole('button', { name: '6', exact: true }).click();
      await expect(canvas).toHaveAccessibleName(/Hold 6,/);
      expect(
        await canvas.evaluate(
          (el: HTMLCanvasElement) =>
            el.getContext('2d')!.getImageData(el.width / 2, el.height / 2, 1, 1).data[3]
        )
      ).toBeGreaterThan(0);
    }
    if (mode === 'crosshair-stability') {
      await page.getByTestId('btn-play-again').click();
      await expect(page.getByTestId('arena-hud')).toBeVisible({ timeout: 8000 });
    }
    await page.reload();
    await expect(last).toBeVisible();
    await expect(last).not.toHaveText('Unavailable');
    await expect(page.getByTestId('pb-' + mode)).toHaveText(String(result.score));
  });
}
