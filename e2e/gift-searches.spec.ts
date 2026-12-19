import { test, expect } from '@playwright/test';
import { addWish, clearGiftSearches, clearWishes, smokeAccounts } from './helpers/api';
import { Account, login, newUserPage, wishCard } from './helpers/flows';

// Gift searches (epic 1401): starting one from someone else's list (sc-3639), the recipient sees nothing of it, and the
// shortlist (sc-3644), choosing and buying (sc-3652), changing it (sc-3771) and stopping it (sc-3731). No participants and no recipient without an account, so no mail
// goes out. Voting needs two participants and is covered by the unit tests, like removing a participant (sc-3771); so is "Het cadeau is afgegeven", because a
// search that is handed over can no longer be deleted. The fixed smoke accounts (sc-3283); afterAll removes the search and
// the wishes again (also `npm run e2e:cleanup`).

const owner: Account = { ...smokeAccounts.owner };
const giver: Account = { ...smokeAccounts.giver };
let searchUrl = '';
const wishA = 'Smoke wandelschoenen';
const wishB = 'Smoke regenjas';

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
    await clearWishes(owner);
    await addWish(owner, wishA, 89);
    await addWish(owner, wishB, 120);
  });

  test.afterAll(async () => {
    await clearGiftSearches(giver);
    await clearWishes(owner);
  });

  test('a giver starts a search from the list of the owner', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, giver);

    await page.goto(`/people/${owner.id}`);
    const widget = page.getByRole('region', { name: `Cadeauzoektocht voor ${owner.firstName}` });
    await expect(widget).toContainText(`${owner.firstName} ziet dit niet`);
    await widget.getByRole('link', { name: 'Nieuwe zoektocht' }).click();
    await expect(page).toHaveURL(`/gifts/new?for=${owner.id}`);
    await expect(page.locator('.recipient-card')).toContainText(`${owner.firstName} ${owner.lastName}`);

    await page.getByLabel('Voor welke gelegenheid?').selectOption({ label: 'Verjaardag' });
    await page.getByLabel('Wanneer geef je het cadeau?').fill(inDays(30));
    await page.getByLabel('Totaal budget').fill('50');
    await page.getByRole('button', { name: 'Start de zoektocht' }).click();

    await expect(page).toHaveURL(/\/gifts\/[0-9a-f]{24}$/);
    searchUrl = new URL(page.url()).pathname;
    await expect(page.locator('h1')).toHaveText(`Verjaardag · ${owner.firstName} ${owner.lastName}`);
    await expect(page.locator('.avatar')).toContainText(`${giver.firstName} ${giver.lastName} (jij)`);
    await expect(page.getByText('Zoektocht aangemaakt. Begin je shortlist.')).toBeVisible();

    // Back on the list: the running search as a tile in the widget.
    await page.goto(`/people/${owner.id}`);
    const toSearch = page.getByRole('region', { name: `Cadeauzoektocht voor ${owner.firstName}` }).locator(`a.tile[href="${searchUrl}"]`);
    await expect(toSearch).toContainText('Verjaardag');
    await expect(toSearch).toContainText('Kiezen');

    // The Cadeau planner (sc-3592), from the user menu: the search as a tile, without gift names.
    await page.getByRole('button', { name: giver.firstName }).click();
    await page.getByRole('link', { name: 'Cadeau planner' }).click();
    await expect(page).toHaveURL('/gifts');
    await expect(page.getByText('Lopend · 1')).toBeVisible();
    const tile = page.locator(`a.tile[href="${searchUrl}"]`);
    await expect(tile).toContainText(`Verjaardag · ${owner.firstName} ${owner.lastName}`);
    await expect(tile).toContainText('Kiezen');
    await expect(tile).toContainText(/nog \d+ dagen/);
    await context.close();
  });

  test('the recipient sees nothing: not on the own list, not at the address of the search', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, owner);
    await expect(page.locator('h1')).toHaveText(`${owner.firstName} ${owner.lastName}`);
    await expect(page.getByText(/zoektocht|cadeau zoeken/i)).toHaveCount(0);

    await page.goto(searchUrl);
    await expect(page.getByText('We vonden deze zoektocht niet.')).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(0);
    await context.close();
  });

  test('the giver builds the shortlist on a large screen', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, giver);
    await page.goto(searchUrl);

    const wishes = page.locator('gimmi-wish-list');
    const shortlist = page.locator('gimmi-shortlist');
    await expect(wishes.getByRole('tab', { name: 'Nog te bekijken · 2' })).toBeVisible();
    await expect(shortlist).toContainText('Nog niets op de shortlist.');

    // A wish on the shortlist, and undone with the toast.
    await wishes.getByRole('button', { name: `${wishA} op de shortlist` }).click();
    await expect(shortlist.locator('.tile')).toHaveCount(1);
    await expect(shortlist.locator('.tile')).toContainText('€89.00');
    await page.getByRole('button', { name: 'Ongedaan maken' }).click();
    await expect(shortlist.locator('.tile')).toHaveCount(0);
    await expect(wishes.getByRole('tab', { name: 'Nog te bekijken · 2' })).toBeVisible();

    // Again, and the other wish "Niet nu", then back.
    await wishes.getByRole('button', { name: `${wishA} op de shortlist` }).click();
    await expect(shortlist.locator('.tile')).toHaveCount(1);
    await wishes.getByRole('button', { name: `${wishB}: niet nu` }).click();
    await wishes.getByRole('tab', { name: 'Niet nu · 1' }).click();
    await wishes.getByRole('button', { name: 'Terugzetten' }).click();
    await wishes.getByRole('tab', { name: 'Nog te bekijken · 1' }).click();
    await expect(wishes.getByText(wishB)).toBeVisible();

    // An own idea; only participants see it.
    await shortlist.getByRole('button', { name: 'Eigen idee' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText(`Het komt niet op de lijst van ${owner.firstName}.`);
    await dialog.getByLabel('Wat?').fill('Smoke workshop pottenbakken');
    await dialog.getByLabel('Ongeveer hoeveel?').fill('45');
    await dialog.getByRole('button', { name: 'Op de shortlist' }).click();
    await expect(dialog).toBeHidden();
    await expect(shortlist.locator('.tile')).toHaveCount(2);
    await expect(shortlist.locator('.tile').filter({ hasText: 'Smoke workshop pottenbakken' })).toContainText('Eigen idee');
    await expect(shortlist).toContainText('samen €134');

    // Alone in the search: no thumbs yet.
    await expect(shortlist.getByRole('button', { name: /Duim omhoog/ })).toHaveCount(0);

    // "Idee bekijken" and off the shortlist.
    await shortlist.getByRole('button', { name: `${wishA} bekijken` }).click();
    await expect(dialog).toContainText(`Van de wenslijst van ${owner.firstName}`);
    await expect(dialog).toContainText('Op de shortlist gezet door jou');
    await dialog.getByRole('button', { name: 'Van de shortlist' }).click();
    await expect(dialog).toBeHidden();
    await expect(shortlist.locator('.tile')).toHaveCount(1);
    await context.close();
  });

  test('on a phone the wish list opens over the page to swipe', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    await login(page, giver);
    await page.goto(searchUrl);

    await page.getByRole('button', { name: 'Uit de wenslijst' }).click();
    const panel = page.locator('gimmi-wish-panel');
    await expect(panel.getByRole('heading', { name: `Wenslijst van ${owner.firstName}` })).toBeVisible();
    // The order of the wishes is the server's: remember which one is on top.
    const top = panel.locator('.card-wish.top .title');
    await expect(top).toHaveText(new RegExp(`${wishA}|${wishB}`));
    const first = (await top.textContent())!.trim();
    const second = first === wishA ? wishB : wishA;
    await panel.getByRole('button', { name: 'Op de shortlist' }).click();
    await expect(panel.locator('.dock')).toContainText('Shortlist: 2');
    await expect(top).toHaveText(second);
    await panel.getByRole('button', { name: 'Terug' }).click();
    await expect(panel.locator('.dock')).toContainText('Shortlist: 1');
    await expect(top).toHaveText(first);
    await panel.getByRole('button', { name: 'Niet nu', exact: true }).click();
    await expect(top).toHaveText(second);
    await panel.getByRole('button', { name: 'Op de shortlist' }).click();
    await expect(panel).toContainText(`Je bekeek alle wensen van ${owner.firstName}.`);
    await panel.getByRole('button', { name: 'Klaar' }).click();
    await expect(panel).toBeHidden();
    await expect(page.locator('gimmi-shortlist .tile')).toHaveCount(2);
    await context.close();
  });

  test('the giver chooses the gift and buys it, part by part', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, giver);
    await page.goto(searchUrl);

    // Kiezen: tick both ideas; the bar shows the total against the budget of € 50.
    const shortlist = page.locator('gimmi-shortlist');
    const boxes = shortlist.getByRole('checkbox');
    await expect(boxes).toHaveCount(2);
    await expect(shortlist.getByRole('button', { name: 'Kies dit cadeau' })).toBeDisabled();
    await boxes.nth(0).check();
    await expect(shortlist.locator('.tile.selected')).toHaveCount(1);
    await boxes.nth(1).check();
    await expect(shortlist.locator('.tile.selected')).toHaveCount(2);
    await expect(shortlist.locator('gimmi-gift-bar')).toContainText('2 ideeën');
    await expect(shortlist.locator('gimmi-gift-bar')).toContainText('boven het budget');

    // Confirm: the wish is reserved in the name of the search.
    await shortlist.getByRole('button', { name: 'Kies dit cadeau' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('De wens wordt gereserveerd voor deze zoektocht.');
    await dialog.getByRole('button', { name: 'Kies en reserveer' }).click();
    await expect(dialog).toBeHidden();

    // Kopen: take on one part, buy both; then the search goes to Afgeven by itself.
    const purchases = page.locator('gimmi-gift-purchases');
    await expect(page.locator('.step.now')).toHaveText('Kopen');
    await expect(purchases).toContainText('Kopen · 0 van 2');
    await purchases.getByRole('button', { name: 'Ik koop het' }).first().click();
    await expect(purchases).toContainText('Jij koopt het');
    await purchases.getByRole('button', { name: 'Gekocht', exact: true }).click();
    await expect(purchases).toContainText('Kopen · 1 van 2');
    await purchases.getByRole('button', { name: 'Ik koop het' }).click();
    await purchases.getByRole('button', { name: 'Gekocht', exact: true }).click();
    await expect(page.locator('.step.now')).toHaveText('Afgeven');
    await expect(purchases).toContainText('Alles is gekocht.');
    await expect(purchases.getByRole('button', { name: 'Het cadeau is afgegeven' })).toBeEnabled();

    // Cancelling a purchase goes back to Kopen; "Keuze wijzigen" back to Kiezen with the bought part locked.
    await purchases.getByRole('button', { name: 'Aankoop annuleren' }).first().click();
    await expect(page.locator('.step.now')).toHaveText('Kopen');
    await purchases.getByRole('button', { name: 'Keuze wijzigen' }).click();
    await expect(page.locator('.step.now')).toHaveText('Kiezen');
    await expect(shortlist.getByRole('checkbox', { disabled: true })).toHaveCount(1);
    await context.close();
  });

  test('the owner changes the search, then stops it: gone from the planner, the wishes are open again (sc-3771, sc-3731)', async ({ browser }) => {
    const { context, page } = await newUserPage(browser);
    await login(page, giver);
    await page.goto(searchUrl);

    // "Wijzigen" (sc-3771): another occasion and budget, at once in the head of the page.
    await page.getByRole('button', { name: 'Wijzigen' }).click();
    const edit = page.getByRole('dialog');
    await expect(edit.getByLabel('Totaal budget')).toHaveValue('50');
    await edit.getByLabel('Gelegenheid').selectOption({ label: 'Kerstmis' });
    await edit.getByLabel('Totaal budget').fill('75');
    await edit.getByRole('button', { name: 'Bewaar' }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByText('De zoektocht is aangepast.')).toBeVisible();
    await expect(page.locator('h1')).toHaveText(`Kerstmis · ${owner.firstName} ${owner.lastName}`);
    await expect(page.locator('.head')).toContainText(/budget €\s?75/);

    // Choose again, so the wishes of the gift are reserved in the name of the search.
    const shortlist = page.locator('gimmi-shortlist');
    await shortlist.getByRole('checkbox', { disabled: false }).check();
    await expect(shortlist.locator('.tile.selected')).toHaveCount(2);
    await shortlist.getByRole('button', { name: 'Kies dit cadeau' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Kies en reserveer' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.step.now')).toHaveText('Kopen');

    await page.getByRole('button', { name: 'Zoektocht stopzetten' }).click();
    await expect(dialog.getByRole('heading', { name: 'Zoektocht stopzetten?' })).toBeVisible();
    await expect(dialog).toContainText(`De reservatie vervalt: wat voor dit cadeau gereserveerd was, staat weer open op de lijst van ${owner.firstName}.`);
    await dialog.getByRole('button', { name: 'Stopzetten' }).click();
    await expect(page).toHaveURL('/gifts');
    await expect(page.getByText(`De zoektocht voor ${owner.firstName} is stopgezet.`)).toBeVisible();
    await expect(page.locator(`a.tile[href="${searchUrl}"]`)).toHaveCount(0);

    await page.goto(searchUrl);
    await expect(page.getByText('We vonden deze zoektocht niet.')).toBeVisible();
    await page.goto(`/people/${owner.id}`);
    await expect(wishCard(page, wishA).getByRole('button', { name: 'Reserveer' })).toBeVisible();
    await expect(wishCard(page, wishB).getByRole('button', { name: 'Reserveer' })).toBeVisible();
    await context.close();
  });
});
