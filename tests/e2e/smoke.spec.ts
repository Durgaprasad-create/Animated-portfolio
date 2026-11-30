import { expect, test } from '@playwright/test';

test.describe('Portfolio Foundation & Animation Lab Smoke Suite', () => {
  test('renders clean `/` opening, skips cleanly to portfolio overlay, and supports independent fallback routes', async ({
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
    await page.goto('/');

    // Landing scene must preserve cinema mystery (no upfront identity or nav bar)
    await expect(page.getByRole('heading', { name: 'Durga Prasad' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Portfolio navigation' })).toHaveCount(0);

    await expect(page.getByTestId('scene-load-status')).toHaveText('Scene: ready', {
      timeout: 30000,
    });
    await expect(page.getByTestId('scene-mist-veil')).toHaveCSS('opacity', '0', {
      timeout: 15000,
    });
    await page.waitForTimeout(800);
    await page.screenshot({
      path: testInfo.outputPath('root-home-combined.png'),
    });

    // Skip Intro enters interactive portfolio workspace directly on `/`
    await page.getByRole('button', { name: 'Skip Intro' }).click();
    const app = page.getByTestId('portfolio-screen-app');
    await expect(app).toBeVisible();
    await expect(app.getByRole('heading', { name: 'Durga Prasad' })).toBeVisible();
    await expect(app.getByText('Software Developer', { exact: true })).toBeVisible();

    await app.getByRole('button', { name: 'Return to World' }).click();
    await expect(page.getByTestId('scene-interaction-state')).toHaveText('CHARACTER_WALKING', {
      timeout: 12000,
    });

    // Standalone accessible routes remain independently navigable without WebGL flow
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
