import { test, expect } from '@playwright/test';

test.describe('Gridshot arena (E2E with test-only input injector)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Dismiss onboarding if present
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
      await page.waitForTimeout(500);
    }
    await page.getByTestId('menu-trigger').click();
    await page.getByTestId('menu-link-training').click();
    await page.waitForSelector('[data-testid="training-page"]', { timeout: 15000 });
    await expect(page.locator('[data-testid="training-page"]')).toBeVisible();
  });

  test('full session lifecycle: countdown -> running -> F3 overlay -> scripted hits/miss -> results -> persistence across reload', async ({
    page,
  }) => {
    // Launch Gridshot arena via expanded panel
    await page.getByTestId('mode-card-gridshot').click();
    await expect(page.getByTestId('training-panel-gridshot')).toBeVisible();
    await page.getByTestId('start-gridshot').click();
    await expect(page.locator('[data-testid="arena-session"]')).toBeVisible();
    await expect(page.locator('[data-testid="btn-start-gridshot"]')).toBeVisible();

    // Start the session (countdown -> running)
    await page.click('[data-testid="btn-start-gridshot"]');
    await expect(page.locator('[data-testid="arena-hud"]')).toBeVisible({ timeout: 15000 });

    // Pause & resume during the running phase
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-testid="pause-overlay"]')).toBeVisible();
    await expect(
      page.locator('[data-testid="pause-overlay"]').getByText('Choose an option below to continue')
    ).toBeVisible();
    const resumeBtn = page.locator('[data-testid="btn-resume"]');
    await expect(resumeBtn).toBeVisible();
    await resumeBtn.click();
    await expect(page.locator('[data-testid="arena-hud"]')).toBeVisible({ timeout: 5000 });

    // Helper to call test-only injector methods in the page context
    const inject = async (name: string, ...args: unknown[]) => {
      await page.evaluate(
        ({ method, a }) => {
          const inj = (window as unknown as { __VALO_TEST_INJECTOR__?: Record<string, unknown> })
            .__VALO_TEST_INJECTOR__;
          return (inj[method] as (...a: unknown[]) => unknown)(...a);
        },
        { method: name, a: args }
      );
    };
    const getState = async () => {
      return page.evaluate(() => {
        const inj = (window as unknown as { __VALO_TEST_INJECTOR__?: Record<string, unknown> })
          .__VALO_TEST_INJECTOR__;
        return (inj.getState as () => unknown)();
      });
    };

    // F3 toggles the debug overlay
    await page.keyboard.press('F3');
    await expect(page.locator('[data-testid="debug-overlay"]')).toBeVisible();
    await expect(
      page.locator('[data-testid="debug-overlay"]').getByText('Refresh Hz')
    ).toBeVisible();
    await page.keyboard.press('F3');
    await expect(page.locator('[data-testid="debug-overlay"]')).not.toBeVisible();

    // Script 3 hits: always aim at the first active target
    for (let i = 0; i < 3; i++) {
      const state = (await getState()) as {
        activeTargets: { yawDeg: number; pitchDeg: number }[];
      };
      const targets = state.activeTargets;
      expect(targets.length).toBeGreaterThan(0);
      const t = targets[0];
      await inject('aimAtAndShoot', Date.now(), t.yawDeg, t.pitchDeg);
    }

    // Script 1 miss: aim far away from any target
    await inject('aimAtAndShoot', Date.now(), 90, 0);

    // Force the session to finish and save
    await inject('finish');

    // Results screen with exact expected score: 100*3 - 50*1 = 250
    await expect(page.locator('[data-testid="results-screen"]')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('[data-testid="results-score"]')).toHaveText('250');
    await expect(page.locator('[data-testid="results-hits"]')).toHaveText('3');
    await expect(page.locator('[data-testid="results-misses"]')).toHaveText('1');
    await expect(page.locator('[data-testid="results-accuracy"]')).toHaveText('75.0%');
    // Personal best should have been updated (first session)
    await expect(page.locator('[data-testid="results-personal-best"]')).toBeVisible();

    // Persistence across reload: personal best and last result survive inside expanded panel
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="training-page"]')).toBeVisible();
    await page.getByTestId('mode-card-gridshot').click();
    await expect(page.getByTestId('training-panel-gridshot')).toBeVisible();
    await expect(page.getByTestId('pb-gridshot')).toContainText('250');
  });
});
