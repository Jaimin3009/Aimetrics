import { test, expect } from '@playwright/test';

test.describe('Onboarding', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
  });

  test('should show onboarding modal on fresh launch', async ({ page }) => {
    await expect(page.locator('[data-testid="onboarding-skip"]')).toBeVisible();
    await expect(page.locator('text=YOUR PERFECT SENSITIVITY IS WAITING.')).toBeVisible();
    await expect(
      page.locator(
        'text=Stop guessing. Start measuring. Discover the sensitivity that matches your aim.'
      )
    ).toBeVisible();
    await expect(page.locator('text=START MY AIM ANALYSIS')).toBeVisible();
    await expect(page.locator('text=VIEW HOW IT WORKS')).toBeVisible();
  });

  test('should dismiss onboarding with Skip and persist across reload', async ({ page }) => {
    await expect(page.locator('[data-testid="onboarding-skip"]')).toBeVisible();
    await page.click('[data-testid="onboarding-skip"]');
    await page.waitForTimeout(1000);

    // Onboarding should be dismissed
    await expect(page.locator('[data-testid="onboarding-skip"]')).not.toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();

    // Reload and verify onboarding does not reappear
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="onboarding-skip"]')).not.toBeVisible();
  });

  test('should complete onboarding via profile save and persist across reload', async ({
    page,
  }) => {
    await expect(page.locator('[data-testid="onboarding-skip"]')).toBeVisible();
    await page.click('text=START MY AIM ANALYSIS');

    // Should be on profile step
    await expect(page.locator('text=Your Profile')).toBeVisible();
    await expect(page.locator('input[id="name"]')).toBeVisible();

    // Edit DPI and sensitivity
    await page.fill('input[id="mouse-dpi"]', '1600');
    await page.fill('input[id="in-game-sensitivity"]', '0.085');

    // Verify computed eDPI updates inside the onboarding dialog (1600 * 0.085 = 136)
    await expect(page.locator('[role="dialog"]').locator('text=136')).toBeVisible();

    // Save and continue
    await page.click('text=Save & Continue');

    // Should be on calibration step
    await expect(page.locator('text=Calibration (Optional)')).toBeVisible();
    await page.click('[data-testid="onboarding-skip"]');

    // Dashboard should be visible
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();

    // Reload and verify profile persisted
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=1600')).toBeVisible(); // DPI persisted
  });
});

test.describe('Sidebar Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    // Dismiss onboarding if present
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
    }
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

  test('should navigate to Tracker page with Stage 2 mock banner and controls', async ({
    page,
  }) => {
    await page.click('[data-testid="nav-tracker"]');
    await expect(page.locator('[data-testid="tracker-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="tracker-page"] h1')).toContainText('Valorant Tracker');
    await expect(page.locator('[data-testid="mock-data-banner"]')).toContainText(
      'SAMPLE / FICTIONAL DATA'
    );
    await expect(page.getByRole('button', { name: 'Sync Sample Data' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Match History' })).toBeVisible();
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
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
    }
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();
  });

  test('"Start Session" button navigates to /training', async ({ page }) => {
    await page.click('button:has-text("Start Session")');
    await expect(page.locator('[data-testid="training-page"]')).toBeVisible();
    await expect(page.locator('[data-testid="training-page"] h1')).toContainText('Aim Training');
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

test.describe('Profile Management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
    }
  });

  test('editing active profile DPI/sens updates computed eDPI & cm/360 and persists across reload', async ({
    page,
  }) => {
    await expect(page.locator('[data-testid="dashboard-page"]')).toBeVisible();

    // Click edit profile
    await page.click('[data-testid="dashboard-edit-profile"]');

    // Profile editor modal should open
    await expect(page.locator('text=Edit Profile')).toBeVisible();

    // Change DPI
    await page.fill('input[id="mouse-dpi"]', '1200');
    // Change sensitivity
    await page.fill('input[id="in-game-sensitivity"]', '0.2');

    // Verify computed values inside the profile editor dialog ([role="dialog"] is a portal)
    // 1200 * 0.2 = 240 eDPI; cm/360 = 914.4 / (0.07 * 240) = 54.43 cm
    await expect(page.locator('[role="dialog"]').locator('text=240')).toBeVisible();
    await expect(page.locator('[role="dialog"]').locator('text=54.43 cm')).toBeVisible();

    // Save
    await page.click('text=Save Changes');

    // Dashboard should show updated values
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=1200')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=0.2')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=240')).toBeVisible();
    await expect(
      page.locator('[data-testid="dashboard-page"]').locator('text=54.43 cm')
    ).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=1200')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=0.2')).toBeVisible();
    await expect(page.locator('[data-testid="dashboard-page"]').locator('text=240')).toBeVisible();
    await expect(
      page.locator('[data-testid="dashboard-page"]').locator('text=54.43 cm')
    ).toBeVisible();
  });
});

test.describe('Settings Page Controls', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
      await page.click('[data-testid="onboarding-skip"]');
    }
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
    await expect(page.locator('input[id="crosshair-size"]')).toBeVisible();
  });

  test('should have crosshair color picker', async ({ page }) => {
    await expect(page.locator('label[for="crosshair-color"]')).toBeVisible();
    await expect(page.locator('input[id="crosshair-color"]')).toBeVisible();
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
    await expect(page.locator('input[id="hfov"]')).toBeVisible();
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

  test('should show data storage section with working controls', async ({ page }) => {
    // Storage stats should be displayed
    await expect(
      page.locator('[data-testid="settings-page"]').locator('text=Profiles').first()
    ).toBeVisible();
    await expect(
      page.locator('[data-testid="settings-page"]').locator('text=Settings').first()
    ).toBeVisible();
    await expect(
      page.locator('[data-testid="settings-page"]').locator('text=Trajectory Bytes').first()
    ).toBeVisible();
    await expect(
      page.locator('[data-testid="settings-page"]').locator('text=Database Size').first()
    ).toBeVisible();

    // Export button should be enabled
    await expect(page.locator('[data-testid="export-all-button"]')).toBeEnabled();
    await expect(page.locator('[data-testid="export-all-button"]')).toContainText(
      'Export All Data (JSON)'
    );

    // Clear trajectories button should be enabled
    await expect(page.locator('[data-testid="clear-trajectories-button"]')).toBeEnabled();

    // Delete all data button should be enabled
    await expect(page.locator('[data-testid="delete-all-button"]')).toBeEnabled();
  });

  test('export all data triggers download', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');
    await page.click('[data-testid="export-all-button"]');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('valo-sens-lab-export.json');
  });

  test('delete all data shows confirmation modal and resets data', async ({ page }) => {
    await page.click('[data-testid="delete-all-button"]');

    // Confirmation dialog should open
    await expect(page.locator('role=dialog')).toBeVisible();
    await expect(page.locator('[data-testid="confirm-delete-all-button"]')).toBeVisible();

    // Cancel
    await page.click('text=Cancel');
    await expect(page.locator('role=dialog')).not.toBeVisible();

    // Confirm delete
    await page.click('[data-testid="delete-all-button"]');
    await page.click('[data-testid="confirm-delete-all-button"]');

    // Should reset to onboarding (onboarding completed = false)
    await expect(page.locator('[data-testid="onboarding-skip"]')).toBeVisible();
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
      // Dismiss onboarding if present on dashboard
      if (path === '/') {
        if ((await page.locator('[data-testid="onboarding-skip"]').count()) > 0) {
          await page.click('[data-testid="onboarding-skip"]');
          await page.waitForTimeout(500);
        }
      }
      expect(errors).toHaveLength(0);
    }
  });
});
