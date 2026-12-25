import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\jaimin\\.gemini\\antigravity\\brain\\e131ed33-5b8a-4865-a365-f5ea98f2ab9e';

async function dismissOnboarding(page: Page) {
  if ((await page.getByTestId('onboarding-skip').count()) > 0) {
    await page.getByTestId('onboarding-skip').click();
    await page.waitForTimeout(250);
  }
}

async function navigateMenu(page: Page, linkTestId: string) {
  await page.getByTestId('menu-trigger').click();
  await page.getByTestId(linkTestId).click();
}

test.describe('Drill Upgrade, Daylight/Dark, Closing Animations & Diagnostics Fix', () => {
  test('settings, modal closing animations, and mouse diagnostics run twice cleanly', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await dismissOnboarding(page);

    // 1. Settings: Daylight default + Sound Volume + Modal closing animation (button, Esc, backdrop)
    await navigateMenu(page, 'menu-link-settings');
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await expect(page.getByTestId('arena-theme-daylight')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('sound-volume-slider')).toBeVisible();
    await page.getByTestId('sound-volume-slider').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'settings-daylight-volume.png') });

    // Modal close via Cancel button (reverse closing animation keeps .is-closing briefly)
    await page.getByTestId('delete-all-button').click();
    await expect(page.locator('.modal-overlay')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.locator('.modal-overlay')).toHaveCount(0, { timeout: 1000 });

    // Modal close via Esc
    await page.getByTestId('delete-all-button').click();
    await expect(page.locator('.modal-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.modal-overlay')).toHaveCount(0, { timeout: 1000 });

    // Modal close via outside click
    await page.getByTestId('delete-all-button').click();
    await expect(page.locator('.modal-overlay')).toBeVisible();
    await page.mouse.click(20, 20);
    await expect(page.locator('.modal-overlay')).toHaveCount(0, { timeout: 1000 });

    // 2. Mouse Diagnostics: verify Start visibly starts, shows Stop/progress, and works TWICE
    await navigateMenu(page, 'menu-link-diagnostics');
    await expect(page.getByTestId('diagnostics-page')).toBeVisible();

    for (let run = 1; run <= 2; run++) {
      // Smoothness test (Start on run 1, Run again on run 2)
      const smoothBtn =
        run === 1
          ? page.getByTestId('diag-smoothness-start')
          : page
              .getByTestId('diag-smoothness-restart')
              .or(page.getByTestId('diag-smoothness-start'));
      await smoothBtn.scrollIntoViewIfNeeded();
      await smoothBtn.click();
      // Either live running UI (Stop button) or honest pointer-lock error message — never silent no-op
      const smoothStop = page.getByTestId('diag-smoothness-stop');
      const smoothDone = page.getByTestId('diag-smoothness-results');
      const smoothErr = page.getByTestId('diag-smoothness-error');
      const smoothState = await Promise.race([
        smoothStop.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'running' as const),
        smoothDone.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'done' as const),
        smoothErr.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'error' as const),
      ]).catch(() => 'none' as const);
      expect(smoothState).not.toBe('none');
      if (run === 1) {
        await page.screenshot({ path: path.join(ARTIFACT_DIR, 'diagnostics-running.png') });
      }
      if (smoothState === 'running') {
        const isLocked = await page.evaluate(() => Boolean(document.pointerLockElement));
        if (isLocked) {
          await page.keyboard.press('Escape');
        } else {
          await smoothStop.click();
        }
        await expect(smoothStop).toHaveCount(0, { timeout: 3000 });
        await expect(smoothDone).toBeVisible({ timeout: 3000 });
      }
      if (smoothState === 'running' || smoothState === 'done') {
        await expect(page.getByTestId('diag-smoothness-restart')).toBeVisible();
      }

      // Click-Response test (Start on run 1, Run again on run 2)
      const clickBtn =
        run === 1
          ? page.getByTestId('diag-click-start')
          : page.getByTestId('diag-click-restart').or(page.getByTestId('diag-click-start'));
      await clickBtn.scrollIntoViewIfNeeded();
      await clickBtn.click();
      const clickStop = page.getByTestId('diag-click-stop');
      await expect(clickStop).toBeVisible({ timeout: 3000 });
      await clickStop.click();
      await expect(clickStop).toHaveCount(0, { timeout: 3000 });

      // Stability Hold test (Start on run 1, Run again on run 2)
      const stabBtn =
        run === 1
          ? page.getByTestId('diag-stability-start')
          : page.getByTestId('diag-stability-restart').or(page.getByTestId('diag-stability-start'));
      await stabBtn.scrollIntoViewIfNeeded();
      await stabBtn.click();
      const stabStop = page.getByTestId('diag-stability-stop');
      const stabDone = page.getByTestId('diag-stability-results');
      const stabErr = page.getByTestId('diag-stability-error');
      const stabState = await Promise.race([
        stabStop.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'running' as const),
        stabDone.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'done' as const),
        stabErr.waitFor({ state: 'visible', timeout: 3000 }).then(() => 'error' as const),
      ]).catch(() => 'none' as const);
      expect(stabState).not.toBe('none');
      if (stabState === 'running') {
        const isLocked = await page.evaluate(() => Boolean(document.pointerLockElement));
        if (isLocked) {
          await page.keyboard.press('Escape');
        } else {
          await stabStop.click();
        }
        await expect(stabStop).toHaveCount(0, { timeout: 3000 });
        await expect(stabDone).toBeVisible({ timeout: 3000 });
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test('plays Gridshot end-to-end in Daylight and Dark modes with screenshots', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', err => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await dismissOnboarding(page);

    // Go to Training
    await navigateMenu(page, 'menu-link-training');
    await expect(page.getByTestId('mode-card-gridshot')).toBeVisible();

    // Rapid open/close panel check (no stuck overlay)
    await page.getByTestId('mode-card-gridshot').click();
    await expect(page.getByTestId('training-panel-gridshot')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByTestId('mode-card-gridshot').click();
    await expect(page.getByTestId('training-panel-gridshot')).toBeVisible();
    await page.getByTestId('start-gridshot').click();

    // Idle "Click to start" in Daylight
    await expect(page.getByTestId('arena-session')).toBeVisible();
    await expect(page.getByRole('button', { name: /click to start/i })).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'arena-idle-daylight.png') });

    // Start countdown -> running (Daylight)
    await page.getByTestId('btn-start-gridshot').click();
    await expect(page.getByTestId('arena-hud')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'arena-running-daylight.png') });

    // Pause overlay & inline Settings screenshot
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-overlay')).toBeVisible();
    await page.waitForTimeout(250);
    await page.getByTestId('btn-pause-settings').click();
    await expect(page.getByTestId('pause-settings-panel')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'arena-pause-settings.png') });
    await page.getByRole('button', { name: 'Done' }).click();

    // Resume triggers short countdown then back to HUD
    await page.getByTestId('btn-resume').click();
    await expect(page.getByTestId('resume-countdown-overlay')).toBeVisible({ timeout: 2000 });
    await expect(page.getByTestId('arena-hud')).toBeVisible({ timeout: 5000 });

    // Inject scripted hits and miss via test-only injector
    const hasInjector = await page.evaluate(() =>
      Boolean((window as unknown as Record<string, unknown>)['__VALO_TEST_INJECTOR__'])
    );
    expect(hasInjector).toBe(true);

    const inject = async (name: string, ...args: unknown[]) => {
      await page.evaluate(
        ({ method, a }) => {
          const inj = (window as unknown as { __VALO_TEST_INJECTOR__: Record<string, unknown> })
            .__VALO_TEST_INJECTOR__;
          return (inj[method] as (...a: unknown[]) => unknown)(...a);
        },
        { method: name, a: args }
      );
    };
    const getState = async () => {
      return page.evaluate(() => {
        const inj = (window as unknown as { __VALO_TEST_INJECTOR__: Record<string, unknown> })
          .__VALO_TEST_INJECTOR__;
        return (inj.getState as () => { activeTargets: { yawDeg: number; pitchDeg: number }[] })();
      });
    };

    for (let i = 0; i < 4; i++) {
      const state = await getState();
      const t = state.activeTargets[0];
      if (!t) break;
      await inject('aimAtAndShoot', Date.now(), t.yawDeg, t.pitchDeg);
    }
    await inject('aimAtAndShoot', Date.now(), 90, 0);
    await inject('finish');

    // Results screen screenshot with performance chart
    await expect(page.getByTestId('results-screen')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'arena-results.png') });
    await expect(page.getByTestId('results-score')).toHaveText('350');
    await expect(page.getByTestId('results-personal-best')).toBeVisible();

    // Back to Training, switch to Dark via Settings, launch Gridshot Dark screenshot
    await page.getByTestId('btn-back-to-training').click();
    await expect(page.getByTestId('training-page')).toBeVisible();
    await navigateMenu(page, 'menu-link-settings');
    await page.getByTestId('arena-theme-dark').click();
    await expect(page.getByTestId('arena-theme-dark')).toHaveAttribute('aria-checked', 'true');
    await navigateMenu(page, 'menu-link-training');
    await page.getByTestId('mode-card-gridshot').click();
    await page.getByTestId('start-gridshot').click();
    await page.getByTestId('btn-start-gridshot').click();
    await expect(page.getByTestId('arena-hud')).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'arena-running-dark.png') });

    // Restore Daylight default
    await page.keyboard.press('Escape');
    await page.getByTestId('btn-pause-settings').click();
    await page.getByRole('button', { name: 'daylight' }).click();
    await page.getByTestId('btn-exit').click();
    await expect(page.getByTestId('training-page')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
