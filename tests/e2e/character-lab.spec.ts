import { expect, test } from '@playwright/test';

test.describe('Character Preview Lab (/dev/character-lab)', () => {
  test('renders rigged character GLB, switches Idle/Walk and angles, and verifies rig readiness', async ({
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
    await page.goto('/dev/character-lab');

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();

    await expect(page.getByTestId('character-load-status')).toHaveText('Character: ready', {
      timeout: 20000,
    });
    await expect(page.getByTestId('character-bone-count')).toHaveText('91');
    await expect(page.getByText('Thumb Tapping: READY')).toBeVisible();
    await expect(page.getByText('Phone Retrieval/Hold: READY')).toBeVisible();

    // Let initial Idle pose & GSAP camera settle, then capture Three-Quarter Idle screenshot
    await expect(page.getByTestId('character-active-clip')).toContainText('Clip: Idle (PLAYING');
    await page.waitForTimeout(900);
    await page.screenshot({
      path: testInfo.outputPath('character-lab-idle.png'),
    });

    // Switch to Walk animation and capture mid-stride screenshot
    await page.getByRole('button', { name: 'Walk', exact: true }).click();
    await expect(page.getByTestId('character-active-clip')).toContainText('Clip: Walk (PLAYING');
    await page.waitForTimeout(700);
    await page.screenshot({
      path: testInfo.outputPath('character-lab-walk.png'),
    });

    // Inspect Back & Backpack angle
    await page.getByRole('button', { name: 'Back & Backpack' }).click();
    await expect(page.getByTestId('character-camera-label')).toHaveText('Angle: Back & Backpack');
    await page.waitForTimeout(950);
    await page.screenshot({
      path: testInfo.outputPath('character-lab-back.png'),
    });

    // Switch back to Idle + Face Closeup angle
    await page.getByRole('button', { name: 'Idle', exact: true }).click();
    await page.getByRole('button', { name: 'Face Closeup' }).click();
    await expect(page.getByTestId('character-camera-label')).toHaveText('Angle: Face Closeup');
    await page.waitForTimeout(950);
    await page.screenshot({
      path: testInfo.outputPath('character-lab-face.png'),
    });

    // Verify Pause / Play / Reset and Skeleton Helper toggle
    await page.getByRole('button', { name: 'Show Rig Bones' }).click();
    await expect(page.getByRole('button', { name: 'Hide Rig Bones' })).toBeVisible();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByTestId('character-active-clip')).toContainText('PAUSED');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByTestId('character-active-clip')).toContainText('PLAYING');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page.getByTestId('character-active-clip')).toContainText('PAUSED · 0%');

    expect(errors).toEqual([]);
  });
});
