import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('should redirect to login page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/.*login/);
  });

  test('should show login form', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByPlaceholder(/name@example.com/i)).toBeVisible();
    await expect(page.getByPlaceholder(/password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  });

  test('should show error on invalid login', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/name@example.com/i).fill('invalid@example.com');
    await page.getByPlaceholder(/password/i).fill('wrongpassword');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    
    // The error message text depends on the actual implementation
    await expect(page.getByText(/invalid/i).first()).toBeVisible();
  });
});
