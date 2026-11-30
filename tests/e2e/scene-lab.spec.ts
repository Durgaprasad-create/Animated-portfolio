import { expect, test } from '@playwright/test';

test.describe('Integrated Morning Walk Scene (/dev/scene-lab)', () => {
  test('renders full-viewport integrated walk with rear tracking, parallax, ambience, and zero UI chrome', async ({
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
    await page.goto('/dev/scene-lab');

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();

    await expect(page.getByTestId('scene-load-status')).toHaveText('Scene: ready', {
      timeout: 30000,
    });
    await expect(page.getByTestId('scene-character-status')).toHaveText('Character: ready');
    await expect(page.getByTestId('scene-environment-status')).toHaveText('Environment: ready');

    // Verify full-viewport canvas coverage with zero visible UI overlay chrome or scrollbars
    const layoutMetrics = await page.evaluate(() => {
      const el = document.querySelector('canvas');
      const rect = el?.getBoundingClientRect();
      return {
        canvasWidth: rect?.width ?? 0,
        canvasHeight: rect?.height ?? 0,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        visibleButtons: Array.from(document.querySelectorAll('button, a, nav')).filter(
          (node) => node.getBoundingClientRect().width > 0,
        ).length,
      };
    });

    expect(layoutMetrics.canvasWidth).toBeGreaterThanOrEqual(1355);
    expect(layoutMetrics.canvasHeight).toBeGreaterThanOrEqual(855);
    expect(layoutMetrics.scrollWidth).toBeLessThanOrEqual(layoutMetrics.innerWidth);
    expect(layoutMetrics.scrollHeight).toBeLessThanOrEqual(layoutMetrics.innerHeight);
    expect(layoutMetrics.visibleButtons).toBe(0);

    // Let mist fade dissolve completely (500ms transition) + intro settle, capture opening composition
    await expect(page.getByTestId('scene-mist-veil')).toHaveCSS('opacity', '0', {
      timeout: 16000,
    });
    await page.waitForTimeout(900);
    await page.screenshot({
      path: testInfo.outputPath('scene-lab-opening.png'),
    });

    // Trigger visitor pointer interaction -> unlocks quiet morning street ambience & subtle parallax
    await expect(page.getByTestId('scene-audio-status')).toHaveText('Ambience: STANDBY');
    await page.mouse.click(680, 430);
    await expect(page.getByTestId('scene-audio-status')).toHaveText('Ambience: PLAYING');

    // Move pointer smoothly toward right side for parallax & allow character to stroll down toward bakery/crosswalk
    await page.mouse.move(1160, 290, { steps: 10 });
    await page.waitForTimeout(2600);
    await page.screenshot({
      path: testInfo.outputPath('scene-lab-midwalk.png'),
    });

    // Move pointer to left side to capture parallax counterbalance
    await page.mouse.move(210, 520, { steps: 10 });
    await page.waitForTimeout(1800);
    await page.screenshot({
      path: testInfo.outputPath('scene-lab-parallax.png'),
    });

    // Verify responsive mobile framing preserves viewport integrity cleanly
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(900);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(mobileOverflow).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath('scene-lab-mobile.png'),
    });

    expect(errors).toEqual([]);
  });
});
