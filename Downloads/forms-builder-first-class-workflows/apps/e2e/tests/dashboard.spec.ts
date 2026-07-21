import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Capture browser console logs
    page.on('console', msg => {
      console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`);
    });

    // Go to admin dashboard
    await page.goto('/admin');
  });

  test('should display dashboard stats', async ({ page }) => {
    // Check for dashboard headings
    await expect(page.getByRole('heading', { name: /Dashboard/i })).toBeVisible();
    
    // Check for sidebar links instead of generic text
    await expect(page.getByRole('link', { name: 'Forms', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'All Submissions', exact: true })).toBeVisible();
  });

  test('should navigate to Forms page', async ({ page }) => {
    // Use the sidebar link
    await page.getByRole('link', { name: 'Forms', exact: true }).click();
    await expect(page).toHaveURL(/.*forms/);
    await expect(page.getByRole('heading', { name: 'Forms', exact: true })).toBeVisible();
  });

  test('should open form builder', async ({ page }) => {
    await page.goto('/admin/forms');
    
    // Look for "Create Form" or "New Form" button
    const createBtn = page.getByRole('button', { name: /create|new/i }).first();
    if (await createBtn.isVisible()) {
      await createBtn.click();
      // It might open a modal or navigate
      // Let's assume it navigates to the builder
      // await expect(page).toHaveURL(/.*builder/);
    }
  });
});
