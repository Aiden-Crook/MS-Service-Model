import { test, expect } from '@playwright/test';

test.describe('Form Builder', () => {
  test.beforeEach(async ({ page }) => {
    // Capture browser console logs
    page.on('console', msg => {
      console.log(`BROWSER CONSOLE [${msg.type()}]: ${msg.text()}`);
    });
    
    // Go to forms list
    await page.goto('/admin/forms');
  });

  test('should create a new form and add elements', async ({ page }) => {
    test.setTimeout(120000); // 2 minutes
    
    console.log('Clicking Create Form button...');
    await page.getByRole('button', { name: 'Create Form', exact: true }).click();
    
    console.log('Clicking Create New Form menu item...');
    await page.getByRole('menuitem', { name: 'Create New Form', exact: true }).click();

    // 2. Wait for builder to load
    console.log('Waiting for URL redirect...');
    await expect(page).toHaveURL(/.*admin\/forms\/builder/);
    
    const saveDraftButton = page.getByRole('button', { name: /Save Draft/i, exact: true });
    const errorMsg = page.getByText(/Failed to load form data|Loading timed out/i);

    console.log('Waiting for builder UI to load (Save Draft button or error)...');
    // Wait for either the builder to load or an error to appear
    await Promise.race([
      saveDraftButton.waitFor({ state: 'visible', timeout: 90000 }).catch(() => {
        console.log('Save Draft button wait timed out');
      }),
      errorMsg.waitFor({ state: 'visible', timeout: 90000 }).catch(() => {
        console.log('Error message wait timed out');
      }),
    ]);

    if (await errorMsg.isVisible()) {
      const text = await errorMsg.textContent();
      console.error(`Form builder error visible: ${text}`);
      throw new Error(`Form builder failed to load: ${text}`);
    }

    console.log('Checking if Save Draft button is visible...');
    await expect(saveDraftButton).toBeVisible({ timeout: 1000 });
    console.log('Form builder loaded successfully!');

    // 3. Add a page
    // Using a more flexible locator for the Add Page button
    const addPageButton = page.getByRole('button', { name: /Add Page/i });
    await expect(addPageButton).toBeVisible({ timeout: 30000 });
    await addPageButton.click();
    
    // 4. Select the page in hierarchy
    // The page title will be "Page 1"
    await page.getByRole('treeitem', { name: /Page 1/i }).click();

    // 5. Add a section
    await page.getByRole('button', { name: 'Add Section', exact: true }).click();

    // 6. Select the section in hierarchy
    // The section title will be "Section 1"
    await page.getByRole('treeitem', { name: /Section 1/i }).click();

    // 7. Add a field
    await page.getByRole('button', { name: 'Add Field', exact: true }).click();

    // 8. Verify field appears in canvas
    // CanvasPanel renders the form, we can check for "New text field"
    await expect(page.getByText('New text field')).toBeVisible();

    // 9. Save the draft
    await page.getByRole('button', { name: 'Save Draft', exact: true }).click();
    
    // 10. Check for success toast
    // The toast title is "Success" (t('success'))
    await expect(page.getByText(/Success/i)).toBeVisible();

    // 11. Go back to forms list
    await page.goto('/admin/forms');

    // 12. Verify the form exists in the list
    // The default title for a new form is "Untitled Form" (t('untitled_form'))
    await expect(page.getByRole('cell', { name: 'Untitled Form' }).first()).toBeVisible();
  });
});
