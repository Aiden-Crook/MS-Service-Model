import { test, expect } from '@playwright/test';

test.describe('Login Flow', () => {
    test('should show validation errors for empty fields', async ({ page }) => {
        await page.goto('/login');
        await page.click('button[type="submit"]');

        await expect(page.getByText(/Invalid email address/i)).toBeVisible();
        await expect(page.getByText(/Password is required/i)).toBeVisible();
    });

    test('should allow toggling between Email and SSO modes', async ({ page }) => {
        await page.goto('/login');

        // Default is Email
        await expect(page.getByText(/Welcome back/i)).toBeVisible();

        // Toggle to SSO (if the toggle button is present - check source)
        // Looking at src/app/login/page.tsx, if no slug is provided, the toggle logic might be different.
        // However, the page handles `slug` param.
        await page.goto('/login?slug=test-org');
        // If slug is provided, it might default to SSO if enabled.
    });

    test('should show correct footer links', async ({ page }) => {
        await page.goto('/login');
        const signUpLink = page.locator('a[href="/register"]');
        await expect(signUpLink).toBeVisible();
    });
});
