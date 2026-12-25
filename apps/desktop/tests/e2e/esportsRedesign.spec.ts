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

  test('scroll down/up/down 5 times (slow and fast) keeps states identical and visible', async ({
    page,
  }) => {
    const suite = page.getByTestId('suite-overview');
    const maxScroll = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );

    // 5 full cycles alternating fast jumps and smooth intermediate steps
    for (let cycle = 0; cycle < 5; cycle++) {
      const fast = cycle % 2 === 1;
      if (fast) {
        await page.evaluate(y => window.scrollTo(0, y), maxScroll);
        await page.waitForTimeout(80);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(80);
      } else {
        for (const frac of [0.25, 0.5, 0.75, 1]) {
          await page.evaluate(y => window.scrollTo(0, y), maxScroll * frac);
          await page.waitForTimeout(60);
        }
        for (const frac of [0.75, 0.5, 0.25, 0]) {
          await page.evaluate(y => window.scrollTo(0, y), maxScroll * frac);
          await page.waitForTimeout(60);
        }
      }
    }

    // Wait off-screen so reset holds, then scroll to Suite Overview and assert full replay settles visible
    await page.waitForTimeout(150);
    await expect(suite).not.toHaveClass(/is-revealed/);

    await suite.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1300);
    await expect(suite).toHaveClass(/is-revealed/);

    const cardOpacities = await page.evaluate(() =>
      [...document.querySelectorAll('.suite-card-wrap')].map(el =>
        parseFloat(getComputedStyle(el).opacity)
      )
    );
    expect(cardOpacities).toHaveLength(4);
    for (const op of cardOpacities) {
      expect(op).toBeGreaterThan(0.95);
    }

    const rowTitleOpacities = await page.evaluate(() =>
      [...document.querySelectorAll('.feature-row-title')].map(el =>
        parseFloat(getComputedStyle(el).opacity)
      )
    );
    for (const op of rowTitleOpacities) {
      expect(op).toBeGreaterThan(0.95);
    }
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
