import { expect, test } from '@playwright/test';

test.describe('Portfolio Foundation & Animation Lab Smoke Suite', () => {
  test('supports independent portfolio routes', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1360, height: 860 });
    await page.goto('/portfolio');
    await expect(page.getByRole('heading', { name: 'Durga Prasad' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Portfolio navigation' })
      .getByRole('link', { name: 'About' })
      .click();
    await expect(page.getByRole('heading', { name: 'About' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Résumé' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Portfolio navigation' })
      .getByRole('link', { name: 'Experience' })
      .click();
    await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible();
    await expect(page.getByText(/Ailenc/).first()).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Portfolio navigation' })
      .getByRole('link', { name: 'Projects' })
      .click();
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
    await expect(page.getByText('Clinical Workflow Platform (Placeholder)')).toBeVisible();

    await page.getByRole('tab', { name: /Websites/i }).click();
    await expect(page.getByText('Modern Business Showcase (Placeholder)')).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Portfolio navigation' })
      .getByRole('link', { name: 'Contact' })
      .click();
    await expect(page.getByRole('heading', { name: 'Contact' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('renders /dev/animation-lab, loads Blender GLB, controls playback, camera, scroll, audio & state guards', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('/dev/animation-lab');

    // WebGL Canvas check
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(200);
    expect(box!.height).toBeGreaterThan(200);

    // Verify Blender-exported GLB loads and populates clips
    await expect(page.getByTestId('glb-status')).toHaveText('GLB: ready', { timeout: 15000 });
    const clipSelect = page.locator('#clip-select');
    await expect(clipSelect).toContainText('LabBeaconCycle');
    await expect(clipSelect).toContainText('LabRingOrbit');

    // Verify Play / Pause / Reset controls
    await expect(page.getByTestId('playback-status')).toContainText('PLAYING');
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await expect(page.getByTestId('playback-status')).toContainText('PAUSED');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByTestId('playback-status')).toContainText('PLAYING');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page.getByTestId('playback-status')).toContainText('PAUSED · 0%');

    // Verify ScrollTrigger scrub updates progress
    const scrollSection = page.getByTestId('scroll-trigger-section');
    await scrollSection.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect
      .poll(async () => {
        const text = await page.getByTestId('scroll-progress-value').innerText();
        return Number.parseInt(text, 10);
      })
      .toBeGreaterThan(0);

    // Verify GSAP camera preset selection
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Over-Shoulder' }).click();
    await expect(page.getByText('Cam: Over-Shoulder')).toBeVisible();

    // Verify user-triggered Howler.js audio unlock
    await expect(page.getByTestId('audio-unlock-status')).toHaveText('Awaiting visitor click');
    await page.getByRole('button', { name: 'Trigger Notification Chime' }).click();
    await expect(page.getByTestId('audio-unlock-status')).toHaveText('Unlocked');

    // Verify interaction state machine guards
    await expect(page.getByTestId('machine-state')).toHaveText('CITY_IDLE');
    await page.getByRole('button', { name: 'OPEN_NOTIFICATION', exact: true }).click();
    await expect(page.getByTestId('machine-rejected')).toContainText('Guarded:');
    await page.getByRole('button', { name: 'START_WALK', exact: true }).click();
    await expect(page.getByTestId('machine-state')).toHaveText('CHARACTER_WALKING');

    // Verify GLB error & recovery UI
    await page.getByRole('button', { name: 'Test Load Error State' }).click();
    await expect(page.getByRole('alert')).toContainText('GLB Asset Load Failed');
    await page.getByRole('button', { name: 'Retry Valid GLB' }).click();
    await expect(page.getByTestId('glb-status')).toHaveText('GLB: ready', { timeout: 15000 });

    // Ignore 404 console error triggered explicitly during the simulated missing-asset test
    const unexpectedErrors = errors.filter(
      (msg) => !msg.includes('missing-asset.glb') && !msg.includes('404'),
    );
    expect(unexpectedErrors).toEqual([]);
  });
});
