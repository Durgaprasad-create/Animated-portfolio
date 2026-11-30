import { expect, test } from '@playwright/test';

test.describe('Morning Street Environment Lab (/dev/environment-lab)', () => {
  test('renders hybrid 2.5D street environment, switches presets/toggles, and captures views', async ({
    page,
  }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1360, height: 860 });
    await page.goto('/dev/environment-lab');

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();

    await expect(page.getByTestId('environment-load-status')).toHaveText('Environment: ready', {
      timeout: 25000,
    });
    await expect(page.getByTestId('environment-camera-label')).toHaveText('View: Primary Vista');
    await expect(page.getByTestId('environment-breeze-status')).toContainText('ACTIVE');
    await expect(page.getByTestId('environment-pedestrian-slots')).toHaveText('3');

    // Allow GLB textures, 2.5D sky/horizon, and WebGL shadows to settle before screenshot
    await page.waitForTimeout(1600);
    await page.screenshot({
      path: testInfo.outputPath('env-lab-primary.png'),
    });

    // Bakery Corner close inspection
    await page.getByRole('button', { name: 'Daily Bakery' }).click();
    await expect(page.getByTestId('environment-camera-label')).toHaveText('View: Daily Bakery');
    await page.waitForTimeout(1700);
    await page.screenshot({
      path: testInfo.outputPath('env-lab-bakery.png'),
    });

    // Hidamari Cafe close inspection
    await page.getByRole('button', { name: 'Hidamari Cafe' }).click();
    await expect(page.getByTestId('environment-camera-label')).toHaveText('View: Hidamari Cafe');
    await page.waitForTimeout(1700);
    await page.screenshot({
      path: testInfo.outputPath('env-lab-cafe.png'),
    });

    // Tree canopy, catenary wires & painted sky clouds
    await page.getByRole('button', { name: 'Canopy & Sky' }).click();
    await expect(page.getByTestId('environment-camera-label')).toHaveText('View: Canopy & Sky');
    await page.waitForTimeout(1700);
    await page.screenshot({
      path: testInfo.outputPath('env-lab-canopy.png'),
    });

    // Future over-the-shoulder perspective verification
    await page.getByRole('button', { name: 'Eye-Level Ref' }).click();
    await expect(page.getByTestId('environment-camera-label')).toHaveText('View: Eye-Level Ref');
    await page.waitForTimeout(1700);
    await page.screenshot({
      path: testInfo.outputPath('env-lab-overshoulder.png'),
    });

    // Walk corridor & sun/breeze interactive controls verification
    await page.getByRole('button', { name: 'Primary Vista' }).click();
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Pause Breeze' }).click();
    await expect(page.getByTestId('environment-breeze-status')).toContainText('PAUSED');
    await page.getByRole('button', { name: 'Show Walk Lane' }).click();
    await expect(page.getByRole('button', { name: 'Hide Walk Lane' })).toBeVisible();
    await page.getByRole('button', { name: 'Sun: Clear Morning' }).click();
    await expect(page.getByRole('button', { name: 'Sun: Warm Golden' })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
