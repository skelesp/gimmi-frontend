import { test, expect } from '@playwright/test';
import { clearGiftSearches, smokeAccounts } from './helpers/api';
import { Account, login, newUserPage } from './helpers/flows';

// Gift searches (epic 1401): starting one from someone else's list (sc-3639), and the recipient sees nothing of it.
// No participants and no recipient without an account, so no mail goes out. The fixed smoke accounts (sc-3283);
// afterAll removes the search again (also `npm run e2e:cleanup`).

const owner: Account = { ...smokeAccounts.owner };
const giver: Account = { ...smokeAccounts.giver };
let searchUrl = '';

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().substring(0, 10);
}

test.describe.configure({ mode: 'serial' });

test.describe('gift searches', () => {
  test.beforeAll(async () => {
    await clearGiftSearches(giver);
    await clearGiftSearches(owner);
  });

  test.afterAll(async () => {
    await clearGiftSearches(giver);
  });

  test('a giver starts a search from the list of the owner', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, giver);

    await page.goto(`/people/${owner.id}`);
    await page.getByRole('link', { name: `Zoek samen een cadeau voor ${owner.firstName}` }).click();
    await expect(page).toHaveURL(`/gifts/new?for=${owner.id}`);
    await expect(page.locator('.recipient-card')).toContainText(`${owner.firstName} ${owner.lastName}`);

    await page.getByLabel('Voor welke gelegenheid?').selectOption({ label: 'Verjaardag' });
    await page.getByLabel('Wanneer geef je het cadeau?').fill(inDays(30));
    await page.getByLabel('Totaal budget').fill('50');
    await page.getByRole('button', { name: 'Start de zoektocht' }).click();

    await expect(page).toHaveURL(/\/gifts\/[0-9a-f]{24}$/);
    searchUrl = new URL(page.url()).pathname;
    await expect(page.locator('h1')).toHaveText(`Verjaardag · ${owner.firstName} ${owner.lastName}`);
    await expect(page.locator('.participant')).toContainText(`${giver.firstName} ${giver.lastName} (jij)`);

    // Back on the list: the way to the running search.
    await page.goto(`/people/${owner.id}`);
    const toSearch = page.getByRole('link', { name: /Naar je zoektocht/ });
    await expect(toSearch).toContainText('Kiezen');
    await expect(toSearch).toHaveAttribute('href', searchUrl);
    await context.close();
  });

  test('the recipient sees nothing: not on the own list, not at the address of the search', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, owner);
    await expect(page.locator('h1')).toHaveText(`${owner.firstName} ${owner.lastName}`);
    await expect(page.getByText(/zoektocht|Zoek samen/)).toHaveCount(0);

    await page.goto(searchUrl);
    await expect(page.getByText('We vonden deze zoektocht niet.')).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(0);
    await context.close();
  });
});
