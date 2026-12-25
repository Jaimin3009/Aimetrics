import { test, expect } from '@playwright/test';

test.describe('Luxury circle-reveal menu', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    await expect(page.getByTestId('lux-menu-trigger')).toBeVisible();
  });

  test('trigger sits top-right at 48x48 and stays above overlay', async ({ page }) => {
    const trigger = page.getByTestId('lux-menu-trigger');
    const box = await trigger.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.round(box!.width)).toBe(48);
    expect(Math.round(box!.height)).toBe(48);
    expect(Math.round(1280 - (box!.x + box!.width))).toBe(24);
    expect(Math.round(box!.y)).toBe(24);

    // Closed overlay is inert and hidden
    await expect(page.getByTestId('lux-menu-overlay')).toHaveAttribute('inert', '');

    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('lux-menu-overlay')).toBeVisible();
    await expect(page.getByTestId('lux-menu-overlay')).not.toHaveAttribute('inert');

    // Verify all 3 glass cards render
    await expect(page.getByTestId('lux-card-last-session')).toBeVisible();
    await expect(page.getByTestId('lux-card-quick-start')).toBeVisible();
    await expect(page.getByTestId('lux-card-mouse-status')).toBeVisible();
  });

  test('Esc closes menu and returns focus to trigger', async ({ page }) => {
    const trigger = page.getByTestId('lux-menu-trigger');
    await trigger.click();
    await expect(page.getByTestId('lux-menu-overlay')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    await expect(page.getByTestId('lux-menu-overlay')).toHaveAttribute('inert', '');
  });

  test('rapid mid-animation clicking settles cleanly with zero errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    const trigger = page.getByTestId('lux-menu-trigger');
    // Click rapidly mid-reveal (open -> reverse close -> open -> close)
    await trigger.click();
    await page.waitForTimeout(180);
    await trigger.click();
    await page.waitForTimeout(140);
    await trigger.click();
    await page.waitForTimeout(160);
    await trigger.click();
    await page.waitForTimeout(700);

    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('lux-menu-overlay')).toHaveAttribute('inert', '');
    expect(errors).toEqual([]);
  });

  test('adapts to 900x600 window resize while open', async ({ page }) => {
    await page.getByTestId('lux-menu-trigger').click();
    await expect(page.getByTestId('lux-menu-overlay')).toBeVisible();
    await page.waitForTimeout(800);

    await page.setViewportSize({ width: 900, height: 600 });
    await page.waitForTimeout(150);

    await expect(page.getByTestId('lux-card-last-session')).toBeVisible();
    await expect(page.getByTestId('lux-card-quick-start')).toBeVisible();
    await expect(page.getByTestId('lux-card-mouse-status')).toBeVisible();

    const overflow = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="lux-menu-overlay"]');
      return el ? el.scrollWidth > el.clientWidth + 1 : false;
    });
    expect(overflow).toBe(false);
  });

  test('measures real frame rate during open and close transitions', async ({ page }) => {
    const sampleFrames = (durationMs: number) =>
      page.evaluate(
        ms =>
          new Promise<{ frames: number; avgFps: number; maxDeltaMs: number }>(resolve => {
            const btn = document.querySelector<HTMLButtonElement>(
              '[data-testid="lux-menu-trigger"]'
            );
            btn?.click();
            const deltas: number[] = [];
            let last = performance.now();
            const start = last;
            function step(now: number) {
              deltas.push(now - last);
              last = now;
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
        durationMs
      );

    const sampleIdle = (durationMs: number) =>
      page.evaluate(
        ms =>
          new Promise<{ frames: number; avgFps: number; maxDeltaMs: number }>(resolve => {
            const deltas: number[] = [];
            let last = performance.now();
            const start = last;
            function step(now: number) {
              deltas.push(now - last);
              last = now;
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
        durationMs
      );

    const idleStats = await sampleIdle(600);
    const openStats = await sampleFrames(800);
    await page.waitForTimeout(200);
    const closeStats = await sampleFrames(650);

    console.log('CIRCLE_MENU_IDLE_FPS', JSON.stringify(idleStats));
    console.log('CIRCLE_MENU_OPEN_FPS', JSON.stringify(openStats));
    console.log('CIRCLE_MENU_CLOSE_FPS', JSON.stringify(closeStats));

    expect(openStats.frames).toBeGreaterThan(0);
    expect(closeStats.frames).toBeGreaterThan(0);
  });

  test('respects prefers-reduced-motion cleanly', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    const trigger = page.getByTestId('lux-menu-trigger');
    await trigger.click();
    await expect(page.getByTestId('lux-menu-overlay')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await context.close();
  });
});
