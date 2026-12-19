import { test, expect } from '@playwright/test';

test.describe('Sidebar Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('should display sidebar with all navigation items', async ({ page }) => {
    const sidebar = page.locator('[data-testid="sidebar"]');
    await expect(sidebar).toBeVisible();

    const navItems = [
      'nav-dashboard',
      'nav-training',
      'nav-sensitivity-lab',
      'nav-diagnostics',
      'nav-analytics',
      'nav-coach',
      'nav-settings',
      'nav-tracker',
    ];

    for (const testId of navItems) {
      await expect(page.locator(`[data-testid="${testId}"]`)).toBeVisible();
    }
  });

  test('should navigate to Dashboard by default', async ({ page }) => {
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"] h1')).toContainText('Dashboard');
  });

  test('should navigate to Training page', async ({ page }) => {
    await page.click('[data-testid="nav-training"]');
    await expect(page.locator('[data-testid="training-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="training-page"] h1')).toContainText('Aim Training');
  });

  test('should navigate to Sensitivity Lab page', async ({ page }) => {
    await page.click('[data-testid="nav-sensitivity-lab"]');
    await expect(page.locator('[data-testid="sensitivity-lab-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="sensitivity-lab-page"] h1')).toContainText(
      'Sensitivity Lab'
    );
  });

  test('should navigate to Diagnostics page', async ({ page }) => {
    await page.click('[data-testid="nav-diagnostics"]');
    await expect(page.locator('[data-testid="diagnostics-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="diagnostics-page"] h1')).toContainText(
      'Mouse Diagnostics'
    );
  });

  test('should navigate to Analytics page', async ({ page }) => {
    await page.click('[data-testid="nav-analytics"]');
    await expect(page.locator('[data-testid="analytics-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="analytics-page"] h1')).toContainText('Analytics');
  });

  test('should navigate to Coach page', async ({ page }) => {
    await page.click('[data-testid="nav-coach"]');
    await expect(page.locator('[data-testid="coach-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="coach-page"] h1')).toContainText('Coach');
  });

  test('should navigate to Settings page', async ({ page }) => {
    await page.click('[data-testid="nav-settings"]');
    await expect(page.locator('[data-testid="settings-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="settings-page"] h1')).toContainText('Settings');
  });

  test('should navigate to Tracker page with Coming Soon badge', async ({ page }) => {
    await page.click('[data-testid="nav-tracker"]');
    await expect(page.locator('[data-testid="tracker-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="tracker-page"] h1')).toContainText('Valorant Tracker');
    await expect(page.locator('[data-testid="tracker-page"] .badge-warn')).toContainText(
      'Coming Soon'
    );
    await expect(page.locator('[data-testid="tracker-page"]')).toContainText(
      'Valorant Tracker — Coming Soon (Stage 2)'
    );
  });

  test('should have active state on current page', async ({ page }) => {
    const dashboardLink = page.locator('[data-testid="nav-dashboard"]');
    await expect(dashboardLink).toHaveClass(/active/);

    await page.click('[data-testid="nav-training"]');
    const trainingLink = page.locator('[data-testid="nav-training"]');
    await expect(trainingLink).toHaveClass(/active/);
  });

  test('should collapse and expand sidebar', async ({ page }) => {
    const toggle = page.locator('[data-testid="collapse-toggle"]');
    await expect(toggle).toBeVisible();

    await toggle.click();
    await expect(page.locator('.sidebar')).toHaveClass(/collapsed/);

    await toggle.click();
    await expect(page.locator('.sidebar')).not.toHaveClass(/collapsed/);
  });

  test('should have keyboard accessible navigation', async ({ page }) => {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    const firstNavLink = page.locator('[data-testid="nav-dashboard"]');
    await expect(firstNavLink).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
  });
});

test.describe('Dashboard Navigation Buttons', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
  });

  test('"View All" button navigates to /analytics', async ({ page }) => {
    await page.click('button:has-text("View All")');
    await expect(page.locator('[data-testid="analytics-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="analytics-page"] h1')).toContainText('Analytics');
  });

  test('"Open Lab" button navigates to /sensitivity-lab', async ({ page }) => {
    await page.click('button:has-text("Open Lab")');
    await expect(page.locator('[data-testid="sensitivity-lab-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="sensitivity-lab-page"] h1')).toContainText(
      'Sensitivity Lab'
    );
  });

  test('"Run Calibration" button navigates to /diagnostics', async ({ page }) => {
    await page.click('button:has-text("Run Calibration")');
    await expect(page.locator('[data-testid="diagnostics-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="diagnostics-page"] h1')).toContainText(
      'Mouse Diagnostics'
    );
  });
});

test.describe('Settings Page Controls', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to dashboard first, then use client-side navigation to settings
    // This avoids full page reload issues with lazy-loaded chunks
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.click('[data-testid="nav-settings"]');
    await page.waitForSelector('[data-testid="settings-page"]', { timeout: 15000 });
  });

  test('should display all settings sections', async ({ page }) => {
    await expect(page.locator('#crosshair-heading')).toBeVisible();
    await expect(page.locator('#target-heading')).toBeVisible();
    await expect(page.locator('#gameplay-heading')).toBeVisible();
    await expect(page.locator('#audio-heading')).toBeVisible();
    await expect(page.locator('#debug-heading')).toBeVisible();
    await expect(page.locator('#theme-heading')).toBeVisible();
    await expect(page.locator('#data-heading')).toBeVisible();
    await expect(page.locator('#reset-heading')).toBeVisible();
  });

  test('should have crosshair style selector', async ({ page }) => {
    await expect(page.locator('label:has-text("Style")')).toBeVisible();
    await expect(page.locator('select').first()).toBeVisible();
  });

  test('should have crosshair size input', async ({ page }) => {
    await expect(page.locator('label[for="crosshair-size"]')).toBeVisible();
    await expect(page.locator('input[type="number"]').first()).toBeVisible();
  });

  test('should have crosshair color picker', async ({ page }) => {
    await expect(page.locator('label[for="crosshair-color"]')).toBeVisible();
    await expect(page.locator('input[type="color"]')).toBeVisible();
  });

  test('should have target color selector', async ({ page }) => {
    await expect(page.locator('label[for="target-color"]')).toBeVisible();
    const selects = page.locator('select');
    await expect(selects.nth(1)).toBeVisible();
  });

  test('should have colorblind-safe toggle', async ({ page }) => {
    await expect(page.locator('#target-colorblindSafe-heading')).toBeVisible();
    await expect(page.locator('text=Enable colorblind-safe palette')).toBeVisible();
  });

  test('should have HFOV input with approximation note', async ({ page }) => {
    await expect(page.locator('label[for="hfov"]')).toBeVisible();
    await expect(page.locator('text=approximation of the game')).toBeVisible();
    await expect(page.locator('input[type="number"]').nth(1)).toBeVisible();
  });

  test('should have invert Y toggle', async ({ page }) => {
    await expect(page.locator('text=Invert Y axis (mouse up = look down)')).toBeVisible();
  });

  test('should have sound toggle and test beep button', async ({ page }) => {
    await expect(page.locator('text=Enable sound effects')).toBeVisible();
    await expect(page.locator('[data-testid="test-beep-button"]')).toBeVisible();
  });

  test('should have debug overlay toggle', async ({ page }) => {
    await expect(page.locator('text=Enable debug overlay')).toBeVisible();
  });

  test('should show theme as Dark only', async ({ page }) => {
    await expect(page.locator('text=Only dark theme is available in Stage 1')).toBeVisible();
    await expect(page.locator('.badge-info:has-text("Dark")')).toBeVisible();
  });

  test('should show data storage section with honest note', async ({ page }) => {
    await expect(
      page.locator(
        'text=SQLite storage, export, and delete actions will be enabled in the next database task'
      )
    ).toBeVisible();
    await expect(page.locator('button:has-text("Export (coming soon)")')).toBeDisabled();
    await expect(page.locator('button:has-text("Delete (coming soon)")')).toBeDisabled();
  });

  test('should have reset to defaults button', async ({ page }) => {
    await expect(page.locator('[data-testid="reset-settings-button"]')).toBeVisible();
  });
});

test.describe('Zero Console Errors', () => {
  test('should have no console errors on any page', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    const pages = [
      '/',
      '/training',
      '/sensitivity-lab',
      '/diagnostics',
      '/analytics',
      '/coach',
      '/settings',
      '/tracker',
    ];

    for (const path of pages) {
      errors.length = 0;
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
      expect(errors).toHaveLength(0);
    }
  });
});
