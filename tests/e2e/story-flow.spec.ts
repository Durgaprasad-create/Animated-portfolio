import { expect, test } from '@playwright/test';

test.describe('Full Interactive Portfolio Storytelling Flow (/)', () => {
  test('triggers Hi notification, glides over shoulder to phone, enters portfolio app, and returns to street', async ({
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

    await expect(page.getByTestId('scene-load-status')).toHaveText('Scene: ready', {
      timeout: 30000,
    });
    await expect(page.getByTestId('scene-mist-veil')).toHaveCSS('opacity', '0', {
      timeout: 15000,
    });
    await expect(page.getByTestId('scene-interaction-state')).toHaveText('CHARACTER_WALKING');

    // Confirm identity and main nav remain hidden during opening walk
    await expect(page.getByRole('heading', { name: 'Durga Prasad' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Portfolio navigation' })).toHaveCount(0);

    // Step 1: Visitor interacts (intentional scroll OR click) -> smartphone rises over shoulder
    await page.mouse.move(680, 430);
    await page.mouse.wheel(0, 120);
    await expect(page.getByTestId('scene-interaction-state')).toHaveText('PHONE_VISIBLE', {
      timeout: 12000,
    });

    // Allow GSAP over-the-shoulder camera glide & phone CanvasTexture draw to settle cleanly
    await page.waitForTimeout(1100);
    await page.screenshot({
      path: testInfo.outputPath('story-phone-visible.png'),
    });

    // Step 2: Select notification -> thumb tap + camera dive into smartphone screen -> PORTFOLIO_ACTIVE
    await page.getByTestId('open-notification-cta').click();
    await expect(page.getByTestId('scene-interaction-state')).toHaveText('PORTFOLIO_ACTIVE', {
      timeout: 12000,
    });

    const app = page.getByTestId('portfolio-screen-app');
    await expect(app).toBeVisible();
    await expect(app.getByRole('heading', { name: 'Durga Prasad' })).toBeVisible();
    await expect(app.getByText('Software Developer', { exact: true })).toBeVisible();

    // Navigate interactive sections inside the portfolio overlay (`Projects` Software vs Websites)
    await app.getByRole('button', { name: 'Projects' }).click();
    await expect(app.getByRole('heading', { name: 'Projects' })).toBeVisible();
    await expect(app.getByText('Clinical Workflow Platform (Placeholder)')).toBeVisible();
    await app.getByRole('tab', { name: /Websites/i }).click();
    await expect(app.getByText('Modern Business Showcase (Placeholder)')).toBeVisible();

    await app.getByRole('button', { name: 'Experience' }).click();
    await expect(app.getByRole('heading', { name: 'Experience' })).toBeVisible();
    await expect(app.getByText(/Ailenc/).first()).toBeVisible();

    await app.getByRole('button', { name: 'About' }).click();
    await expect(app.getByRole('heading', { name: 'About' })).toBeVisible();

    await page.waitForTimeout(350);
    await page.screenshot({
      path: testInfo.outputPath('story-portfolio-active.png'),
    });

    // Step 3: Return to morning street world seamlessly
    await app.getByRole('button', { name: 'Return to World' }).click();
    await expect(page.getByTestId('scene-interaction-state')).toHaveText('CHARACTER_WALKING', {
      timeout: 12000,
    });
    await expect(app).toBeHidden();

    await page.waitForTimeout(1350);
    await page.screenshot({
      path: testInfo.outputPath('story-return-to-world.png'),
    });

    expect(errors).toEqual([]);
  });
});
