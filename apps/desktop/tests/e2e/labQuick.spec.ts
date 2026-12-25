import { test, expect } from '@playwright/test';
import type { SessionEngineState, ActiveTarget } from '@valo-sens-lab/engine';

test.describe('Sensitivity Lab quick run', () => {
  test('completes 8 blocks and saves 520 scored exercises', async ({ page }) => {
    test.setTimeout(900000);

    await page.addInitScript(() => {
      Element.prototype.requestPointerLock = async () => {
        // Rapid relocking is simulated here. Native pointer lock remains a manual check.
      };
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByTestId('onboarding-skip').click();
    await page.getByTestId('menu-trigger').click();
    await page.getByTestId('menu-link-sensitivity-lab').click();
    await expect(page.getByTestId('sensitivity-lab-page')).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: 'Preview schedule' }).click();
    await page.getByRole('button', { name: 'Start Lab run' }).click();

    interface Injector {
      tick(tMs: number): void;
      getState(tMs: number): SessionEngineState;
      aimAtAndShoot(tMs: number, yawDeg: number, pitchDeg: number): void;
    }

    const runExercise = async (stepIndex: number) => {
      await page.getByRole('button', { name: 'Start exercise' }).click();
      await page.locator('[data-testid^="btn-start-"]').click();
      await expect(page.getByTestId('countdown-overlay')).toBeVisible();
      await page.evaluate((idx: number) => {
        const c = (window as unknown as { __VALO_TEST_INJECTOR__: Injector })
          .__VALO_TEST_INJECTOR__;
        if (!c) throw new Error('injector missing');
        let t = performance.now() + 3100;
        c.tick(t);
        let state = c.getState(t);
        const isShooting = (idx >= 1 && idx <= 40) || (idx >= 46 && idx <= 65);
        const isTimed = idx === 0 || (idx >= 41 && idx <= 45);
        if (isShooting) {
          const target = state.activeTargets.find((x: ActiveTarget) => x.variant !== 'decoy');
          if (target) {
            c.aimAtAndShoot(t + 250, target.yawDeg, target.pitchDeg);
            c.tick(t + 251);
          }
          return;
        }
        if (isTimed) {
          let iterations = 0;
          while (state.phase !== 'finished' && iterations < 150) {
            t += 100;
            c.tick(t);
            state = c.getState(t);
            iterations++;
          }
        }
      }, stepIndex);
    };

    for (let block = 0; block < 8; block++) {
      for (let step = 0; step < 66; step++) {
        await runExercise(step);
        if (block === 0 && step === 0) {
          await expect(page.getByRole('button', { name: 'Start exercise' })).toBeVisible();
          await page.getByRole('button', { name: 'Pause' }).click();
          await expect(page.getByRole('button', { name: 'Resume' })).toBeEnabled();
          await page.reload();
          await page.getByRole('button', { name: 'Resume saved run' }).click();
          await page.getByRole('button', { name: 'Resume' }).click();
          await expect(page.getByText(/Step 2 \/ 66/)).toBeVisible();
          continue;
        }
        if (step === 65) break;
        await expect(page.getByRole('button', { name: 'Start exercise' })).toBeVisible({
          timeout: 10000,
        });
      }
      if (block < 7) {
        const continueBtn = page.getByRole('button', { name: 'Continue' });
        await expect(continueBtn).toBeDisabled();
        await expect(continueBtn).toBeEnabled({ timeout: 18000 });
        await continueBtn.click();
      }
    }

    await expect(page.getByText(/Run complete\. 520 scored exercises saved\./)).toBeVisible();
    await expect(page.getByTestId('lab-results-view')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('lab-results-header')).toBeVisible();
    await expect(page.getByTestId('lab-winner-sens')).toBeVisible();
    await expect(page.getByText('Algorithm v1')).toBeVisible();
    await expect(page.getByText('Real-Game Validation Plan')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export JSON' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeVisible();
  });
});
