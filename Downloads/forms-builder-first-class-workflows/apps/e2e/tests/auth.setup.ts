import { test as setup, expect } from '@playwright/test';
import path from 'path';

const authFile = path.join(__dirname, '../.auth/user.json');

setup('authenticate as admin', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder(/name@example.com/i).fill('admin@acme.com');
  await page.getByPlaceholder(/password/i).fill('admin123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();

  await expect(page).toHaveURL(/.*admin|.*user/);

  await page.context().storageState({ path: authFile });
});
