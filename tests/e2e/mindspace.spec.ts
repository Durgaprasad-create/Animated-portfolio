import { expect, test } from '@playwright/test';

test('loads the Mindspace model, exposes ODbL data, and supports camera inspection', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.setViewportSize({ width: 1024, height: 640 });
  const model = page.waitForResponse((response) =>
    response.url().endsWith('/models/mindspace/mindspace.glb'),
  );
  await page.goto('/dev/mindspace');
  await expect(page.getByRole('heading', { name: 'Mindspace, Madhapur' })).toBeVisible();
  expect((await model).ok()).toBe(true);
  await expect(page.getByTestId('mindspace-status')).toHaveText('City ready', { timeout: 45000 });
  await expect(page.locator('canvas')).toBeVisible();

  const source = page.getByRole('link', { name: 'ODbL data' });
  const href = await source.getAttribute('href');
  expect(href).toBeTruthy();
  expect((await page.request.get(href!)).ok()).toBe(true);

  await page.keyboard.press('2');
  await expect(page.getByRole('button', { name: 'Street level' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Opening camera' }).click();
  await expect(page.getByRole('button', { name: 'Opening camera' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: testInfo.outputPath('mindspace-opening.png') });
  expect(errors).toEqual([]);
});
