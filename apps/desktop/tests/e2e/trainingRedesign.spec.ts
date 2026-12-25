import { test, expect } from '@playwright/test';
import path from 'node:path';

const ARTIFACT_DIR =
  'C:\\Users\\jaimin\\.gemini\\antigravity\\brain\\e131ed33-5b8a-4865-a365-f5ea98f2ab9e';

test.describe('Training Modes redesign', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    if ((await page.getByTestId('onboarding-skip').count()) > 0) {
      await page.getByTestId('onboarding-skip').click();
    }
    await page.getByTestId('menu-trigger').click();
    await page.getByTestId('menu-link-training').click();
    await expect(page.getByTestId('mode-card-gridshot')).toBeVisible();
  });

  test('captures grid, hover, and expanded panels with keyboard and close checks', async ({
    page,
  }) => {
    // 1. Clean closed grid
    await expect(page.getByTestId('start-gridshot')).toHaveCount(0);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'training-grid.png') });

    // 2. Hover state on Flick card
    const flick = page.getByTestId('mode-card-flick');
    await flick.hover();
    await page.waitForTimeout(260);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'training-hover.png') });

    // 3. Expanded Gridshot panel via Enter key
    const gridshot = page.getByTestId('mode-card-gridshot');
    await gridshot.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('training-panel-gridshot')).toBeVisible();
    await page.waitForTimeout(650);
    await expect(page.getByText('+100 per hit, −50 per miss, minimum 0')).toBeVisible();
    await expect(page.getByTestId('pb-gridshot')).toHaveText('No score yet');
    const startBox = await page.getByTestId('start-gridshot').boundingBox();
    expect(startBox).not.toBeNull();
    expect(startBox!.y + startBox!.height).toBeLessThanOrEqual(800);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'training-panel-gridshot.png') });

    // Switch Gridshot duration inside panel and close via Esc
    await page.getByRole('button', { name: '30s' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('training-panel-gridshot')).toHaveCount(0);

    // 4. Expanded Tracking panel via Space key
    const tracking = page.getByTestId('mode-card-tracking');
    await tracking.focus();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('training-panel-tracking')).toBeVisible();
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'training-panel-tracking.png') });

    // Close via backdrop click
    await page.mouse.click(24, 24);
    await expect(page.getByTestId('training-panel-tracking')).toHaveCount(0);

    // 5. Expanded Flick panel + small window check (900x600)
    await flick.click();
    await expect(page.getByTestId('training-panel-flick')).toBeVisible();
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'training-panel-flick.png') });

    await page.setViewportSize({ width: 900, height: 600 });
    await page.waitForTimeout(200);
    const panelBox = await page.getByTestId('training-panel-flick').boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox!.height).toBeLessThanOrEqual(560);

    await page.getByTestId('tp-close-btn').click();
    await expect(page.getByTestId('training-panel-flick')).toHaveCount(0);
  });
});
