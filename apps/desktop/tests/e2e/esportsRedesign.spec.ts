import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\jaimin\\.gemini\\antigravity\\brain\\e131ed33-5b8a-4865-a365-f5ea98f2ab9e';

test.describe('Esports crimson redesign & single menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    await expect(page.getByTestId('dashboard-page')).toBeVisible();
  });

  test('old sidebar menu is completely gone and only one menu trigger exists', async ({ page }) => {
    expect(await page.locator('[data-testid="sidebar"]').count()).toBe(0);
    expect(await page.locator('.sidebar').count()).toBe(0);
    expect(await page.getByTestId('menu-trigger').count()).toBe(1);
    await expect(page.getByTestId('menu-trigger')).toBeVisible();
  });

  test('captures hero, scroll rows, pinned showcase, and open menu screenshots', async ({
    page,
  }) => {
    await page.waitForTimeout(1300);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'esports-hero.png') });

    await page.evaluate(() => window.scrollTo(0, 920));
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'esports-scroll-features.png') });

    const suite = page.getByTestId('suite-overview');
    await suite.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1200);
    await page.getByTestId('suite-card-training').hover();
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'suite-overview-upgraded.png') });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.getByTestId('menu-trigger').click();
    await page.waitForTimeout(850);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'esports-menu-open.png') });

    await expect(page.getByTestId('menu-overlay')).toBeVisible();
    await expect(page.getByTestId('menu-link-dashboard')).toBeVisible();
    await expect(page.getByTestId('menu-link-tracker')).toBeVisible();
    await expect(page.getByTestId('menu-link-training')).toBeVisible();
    await expect(page.getByTestId('menu-link-sensitivity-lab')).toBeVisible();
    await expect(page.getByTestId('menu-link-diagnostics')).toBeVisible();
    await expect(page.getByTestId('menu-link-settings')).toBeVisible();
  });

  test('menu keyboard navigation, Esc close, resize, and real route switching work', async ({
    page,
  }) => {
    const trigger = page.getByTestId('menu-trigger');
    await trigger.click();
    await expect(page.getByTestId('menu-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();

    await trigger.click();
    await page.getByTestId('menu-link-training').click();
    await expect(page.getByTestId('training-page')).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await page.setViewportSize({ width: 900, height: 600 });
    await trigger.click();
    await expect(page.getByTestId('menu-overlay')).toBeVisible();
    const overflow = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="menu-overlay"]');
      return el ? el.scrollWidth > el.clientWidth + 1 : false;
    });
    expect(overflow).toBe(false);
  });

  test('suite overview cards respond to hover dimming, keyboard focus, and click expand', async ({
    page,
  }) => {
    const suite = page.getByTestId('suite-overview');
    await suite.scrollIntoViewIfNeeded();
    await page.waitForTimeout(900);

    const tracker = page.getByTestId('suite-card-tracker');
    const training = page.getByTestId('suite-card-training');
    await tracker.focus();
    await expect(suite).toHaveClass(/has-active/);
    await expect(tracker).toHaveClass(/is-active/);

    await training.click();
    await expect(page.getByTestId('training-page')).toBeVisible({ timeout: 5000 });
  });

  test('measures real frame rate during scroll and menu open/close', async ({ page }) => {
    const measure = (durationMs: number, action: 'idle' | 'menu' | 'scroll') =>
      page.evaluate(
        ({ ms, act }) =>
          new Promise<{ frames: number; avgFps: number; maxDeltaMs: number }>(resolve => {
            if (act === 'menu') {
              document.querySelector<HTMLButtonElement>('[data-testid="menu-trigger"]')?.click();
            }
            const deltas: number[] = [];
            let last = performance.now();
            const start = last;
            function step(now: number) {
              deltas.push(now - last);
              last = now;
              if (act === 'scroll') {
                window.scrollTo(0, ((now - start) / ms) * 1800);
              }
              if (now - start < ms) {
                requestAnimationFrame(step);
              } else {
                const total = deltas.reduce((a, b) => a + b, 0);
                const avg = total > 0 ? (deltas.length / total) * 1000 : 0;
                resolve({
                  frames: deltas.length,
                  avgFps: Math.round(avg * 10) / 10,
                  maxDeltaMs: Math.round(Math.max(...deltas) * 10) / 10,
                });
              }
            }
            requestAnimationFrame(step);
          }),
        { ms: durationMs, act: action }
      );

    const idle = await measure(600, 'idle');
    const scroll = await measure(700, 'scroll');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    const open = await measure(800, 'menu');
    await page.waitForTimeout(200);
    const close = await measure(650, 'menu');

    console.log('ESPORTS_IDLE_FPS', JSON.stringify(idle));
    console.log('ESPORTS_SCROLL_FPS', JSON.stringify(scroll));
    console.log('ESPORTS_MENU_OPEN_FPS', JSON.stringify(open));
    console.log('ESPORTS_MENU_CLOSE_FPS', JSON.stringify(close));
    expect(open.frames).toBeGreaterThan(0);
    expect(close.frames).toBeGreaterThan(0);
  });
});
