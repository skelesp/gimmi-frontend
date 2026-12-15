// Direct calls to API v2 for the test data of the smoke tests. The tests themselves go through the UI.

// Shared test environment; overridable with E2E_API_URL (base of v2, with /api/v2/).
export const apiUrl = (process.env.E2E_API_URL || 'https://api-test.gimmi.be/api/v2/').replace(/\/?$/, '/');

export const smokePassword = 'Smoke-test-1!';

// Only accounts with this address and name may be touched by the scripts.
export const smokeEmail = /^smoke\+[a-z]+-[a-z0-9]+@gimmi\.be$/;

export interface SmokeAccount { firstName: string; lastName: string; email: string; password: string; id: string; }

// Fixed accounts (sc-3283): set up once in the test database with `npm run e2e:seed`. The specs log in with them
// and only clean up the wishes. Password and ids are in the repo and only apply on test.
export const smokeAccounts: Record<'owner' | 'giver', SmokeAccount> = {
  owner: { firstName: 'Smoke', lastName: 'Eigenaar', email: 'smoke+owner-vast@gimmi.be', password: smokePassword, id: '5e2e00000000000000000001' },
  giver: { firstName: 'Smoke', lastName: 'Gever', email: 'smoke+giver-vast@gimmi.be', password: smokePassword, id: '5e2e00000000000000000002' }
};

// The account that test 1 of core-flows registers in the UI; it is removed before and after the run.
export const newcomerEmail = 'smoke+newcomer-vast@gimmi.be';

export async function call(method: string, path: string, token?: string, body?: unknown): Promise<any> {
  const res = await fetch(apiUrl + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

// The API allows 30 logins per IP per 15 minutes, and a full run already logs in about 25 times in the UI: the helpers
// reuse one token per account within a run (sc-3639).
const tokens = new Map<string, string>();

export async function login(email: string, password: string): Promise<string> {
  const known = tokens.get(email);
  if (known) return known;
  const token: string = (await call('POST', 'auth/token', undefined, { email, password })).token;
  tokens.set(email, token);
  return token;
}

/** Runs `work` with the token of the account; a token that no longer works (401) is replaced once. */
async function withToken<T>(account: SmokeAccount, work: (token: string) => Promise<T>): Promise<T> {
  try {
    return await work(await login(account.email, account.password));
  } catch (err) {
    if (!/ -> 401 /.test((err as Error).message)) throw err;
    tokens.delete(account.email);
    return work(await login(account.email, account.password));
  }
}

/** Removes all wishes of the account (including the reservations and ideas of others on them). Returns the count. */
export async function clearWishes(account: SmokeAccount): Promise<number> {
  return withToken(account, token => clearWishesWith(account, token));
}

/** Puts a wish on the list of the account (gift searches, sc-3644); returns its id. */
export async function addWish(account: SmokeAccount, title: string, euros: number): Promise<string> {
  return withToken(account, async token =>
    (await call('POST', `people/${account.id}/wishes`, token, { title, price: { amount: euros * 100, currency: 'EUR' } })).id);
}

async function clearWishesWith(account: SmokeAccount, token: string): Promise<number> {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const query: string = new URLSearchParams({ limit: '100', ...(cursor ? { cursor } : {}) }).toString();
    const page: { items: { id: string }[]; nextCursor: string | null } = await call('GET', `people/${account.id}/wishes?${query}`, token);
    ids.push(...page.items.map(wish => wish.id));
    cursor = page.nextCursor;
  } while (cursor);
  for (const id of ids) await call('DELETE', `wishes/${id}`, token);
  return ids.length;
}

/** Removes a throwaway account (with its wishes) via `DELETE /me`; if it does not exist, nothing happens. */
export async function removeAccount(email: string, password = smokePassword): Promise<void> {
  let token: string;
  try {
    token = await login(email, password);
  } catch (err) {
    if (/ 401 /.test((err as Error).message)) return;
    throw err;
  }
  await call('DELETE', 'me', token);
  tokens.delete(email);
}

/**
 * Removes the gift searches the account takes part in (sc-3639): the owner deletes a search, a participant leaves it.
 * A search that is handed over stays: the API no longer allows deleting or leaving it (409 `gift-search-phase`). Since
 * sc-3658 every reservation is a search, so core-flows (reserve, then feedback) leaves one behind on every run.
 * Returns the count of searches removed or left.
 */
export async function clearGiftSearches(account: SmokeAccount): Promise<number> {
  return withToken(account, clearGiftSearchesWith);
}

async function clearGiftSearchesWith(token: string): Promise<number> {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const query: string = new URLSearchParams({ limit: '100', ...(cursor ? { cursor } : {}) }).toString();
    const page: { items: { id: string; phase: string }[]; nextCursor: string | null } = await call('GET', `gift-searches?${query}`, token);
    ids.push(...page.items.filter(search => search.phase !== 'handed-over').map(search => search.id));
    cursor = page.nextCursor;
  } while (cursor);
  for (const id of ids) {
    const search: { viewer: { role: string } } = await call('GET', `gift-searches/${id}`, token);
    await call('DELETE', search.viewer.role === 'owner' ? `gift-searches/${id}` : `gift-searches/${id}/membership`, token);
  }
  return ids.length;
}
