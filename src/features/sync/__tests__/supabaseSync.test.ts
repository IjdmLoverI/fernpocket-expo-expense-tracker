import { openRepositories, type Repositories } from '@/db/database';
import { createNodeSqliteDriver, sequentialIds } from '@/test-utils/nodeSqliteDriver';
import { createSupabaseSync, offlineSync } from '../supabaseSync';

type Row = Record<string, unknown>;

/** A tiny stand-in for PostgREST and the sync_seq trigger: upsert on POST, filtered and ordered reads on GET. */
function fakeSupabase() {
  const tables = new Map<string, Map<string, Row>>();
  let sequence = 0;
  const calls: { method: string; path: string; headers: Record<string, string> }[] = [];

  const fetchImpl = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const table = url.pathname.split('/').pop()!;
    const headers = init?.headers as Record<string, string>;
    calls.push({ method: init?.method ?? 'GET', path: url.pathname, headers });
    const rows = tables.get(table) ?? new Map<string, Row>();
    tables.set(table, rows);

    if (init?.method === 'POST') {
      for (const row of JSON.parse(String(init.body)) as Row[]) rows.set(String(row.id), { ...row, sync_seq: (sequence += 1) });
      return new Response(null, { status: 201 });
    }
    const order = url.searchParams.get('order')!.replace(/\.asc$/, '');
    const after = url.searchParams.get(order)?.replace(/^gt\./, '');
    const compare = (a: unknown, b: unknown) => String(a).localeCompare(String(b), 'en', { numeric: true });
    const limit = Number(url.searchParams.get('limit') ?? 1000);
    const result = [...rows.values()]
      .filter((row) => !after || compare(row[order], after) > 0)
      .sort((a, b) => compare(a[order], b[order]))
      .slice(0, limit);
    return new Response(JSON.stringify(result), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });

  const edit = (table: string, id: string, change: Row) => Object.assign(tables.get(table)!.get(id)!, change, { sync_seq: (sequence += 1) });

  return { tables, calls, fetchImpl, edit };
}

async function device(name: string, clock: { now: Date }) {
  const db = createNodeSqliteDriver();
  const repos: Repositories = await openRepositories(db, { now: () => clock.now, newId: sequentialIds(name) });
  return { db, repos };
}

describe('supabase sync', () => {
  it('is off by default', async () => {
    expect(offlineSync.enabled).toBe(false);
    await expect(offlineSync.sync()).resolves.toEqual({ pushed: 0, pulled: 0 });
  });

  it('pushes local changes and pulls them onto a second device', async () => {
    const server = fakeSupabase();
    const clock = { now: new Date('2026-11-07T10:00:00.000Z') };
    const phone = await device('phone', clock);
    const tablet = await device('tablet', clock);
    const options = { url: 'https://demo.supabase.test', anonKey: 'anon', getAccessToken: async () => 'user-jwt', fetchImpl: server.fetchImpl, now: () => clock.now };

    const wallet = await phone.repos.wallets.create({ name: 'Main', currency: 'UAH', icon: 'cash', color: '#000', openingBalanceMinor: 0 });
    await phone.repos.transactions.create({ walletId: wallet, categoryId: null, kind: 'expense', amountMinor: 4_250, occurredOn: '2026-11-07', note: 'Хліб', photoUri: 'file:///local.jpg' });

    const first = await createSupabaseSync({ ...options, db: phone.db }).sync();
    expect(first.pushed).toBe(2);
    expect(server.calls.every((call) => call.headers.Authorization === 'Bearer user-jwt' && call.headers.apikey === 'anon')).toBe(true);
    expect([...server.tables.get('transactions')!.values()][0]).not.toHaveProperty('photo_uri');

    clock.now = new Date('2026-11-07T10:05:00.000Z');
    const second = await createSupabaseSync({ ...options, db: tablet.db }).sync();
    expect(second.pulled).toBe(2);
    const [pulled] = await tablet.repos.transactions.list();
    expect(pulled).toMatchObject({ note: 'Хліб', amountMinor: 4_250, walletName: 'Main', photoUri: null });
  });

  it('keeps the newer side when both edited the same row', async () => {
    const server = fakeSupabase();
    const clock = { now: new Date('2026-11-07T10:00:00.000Z') };
    const phone = await device('p', clock);
    const options = { url: 'https://demo.supabase.test', anonKey: 'anon', getAccessToken: async () => null, fetchImpl: server.fetchImpl, now: () => clock.now };
    const sync = createSupabaseSync({ ...options, db: phone.db });

    const wallet = await phone.repos.wallets.create({ name: 'Local name', currency: 'UAH', icon: 'cash', color: '#000', openingBalanceMinor: 0 });
    await sync.sync();

    // Someone else renamed it later on the server; an older remote edit must not win.
    server.edit('wallets', wallet, { name: 'Remote rename', updated_at: '2026-11-07T11:00:00.000Z' });
    clock.now = new Date('2026-11-07T11:30:00.000Z');
    await sync.sync();
    expect((await phone.repos.wallets.get(wallet))?.name).toBe('Remote rename');

    // Now the phone edits at 12:00 while an older remote edit (11:45) is still waiting to be pulled.
    clock.now = new Date('2026-11-07T12:00:00.000Z');
    await phone.repos.wallets.update(wallet, { name: 'Local wins', currency: 'UAH', icon: 'cash', color: '#000', openingBalanceMinor: 0 });
    server.edit('wallets', wallet, { name: 'Stale', updated_at: '2026-11-07T11:45:00.000Z' });
    await sync.sync();
    expect((await phone.repos.wallets.get(wallet))?.name).toBe('Local wins');
    expect(server.tables.get('wallets')!.get(wallet)!.name).toBe('Local wins');
  });

  it('picks up an edit that reached the server later than newer ones', async () => {
    const server = fakeSupabase();
    const clock = { now: new Date('2026-11-07T09:00:00.000Z') };
    const phone = await device('phone', clock);
    const tablet = await device('tablet', clock);
    const options = { url: 'https://demo.supabase.test', anonKey: 'anon', getAccessToken: async () => 'user-jwt', fetchImpl: server.fetchImpl, now: () => clock.now };
    const phoneSync = createSupabaseSync({ ...options, db: phone.db });
    const tabletSync = createSupabaseSync({ ...options, db: tablet.db });
    const details = { currency: 'UAH', icon: 'cash', color: '#000', openingBalanceMinor: 0 } as const;

    const wallet = await phone.repos.wallets.create({ name: 'Main', ...details });
    await phoneSync.sync();
    await tabletSync.sync();

    clock.now = new Date('2026-11-07T10:00:00.000Z');
    await tablet.repos.wallets.update(wallet, { name: 'Renamed offline', ...details });

    clock.now = new Date('2026-11-07T11:00:00.000Z');
    await phone.repos.wallets.create({ name: 'Cash', ...details });
    await phoneSync.sync();
    await phoneSync.sync();

    clock.now = new Date('2026-11-07T12:00:00.000Z');
    await tabletSync.sync();
    await phoneSync.sync();
    expect((await phone.repos.wallets.get(wallet))?.name).toBe('Renamed offline');
  });

  it('does not skip rows with the same timestamp on a page border', async () => {
    const server = fakeSupabase();
    const clock = { now: new Date('2026-11-07T10:00:00.000Z') };
    const phone = await device('phone', clock);
    const tablet = await device('tablet', clock);
    const options = { url: 'https://demo.supabase.test', anonKey: 'anon', getAccessToken: async () => 'user-jwt', fetchImpl: server.fetchImpl, now: () => clock.now, pageSize: 2 };
    for (const name of ['One', 'Two', 'Three']) {
      await phone.repos.wallets.create({ name, currency: 'UAH', icon: 'cash', color: '#000', openingBalanceMinor: 0 });
    }

    await createSupabaseSync({ ...options, db: phone.db }).sync();
    await createSupabaseSync({ ...options, db: tablet.db }).sync();
    expect(await tablet.repos.wallets.list()).toHaveLength(3);
  });

  it('surfaces HTTP errors', async () => {
    const db = createNodeSqliteDriver();
    await openRepositories(db, { newId: sequentialIds('e') });
    const sync = createSupabaseSync({
      db,
      url: 'https://demo.supabase.test',
      anonKey: 'anon',
      getAccessToken: async () => null,
      fetchImpl: jest.fn(async () => new Response('nope', { status: 401 })),
    });
    await expect(sync.sync()).rejects.toThrow(/401/);
  });
});
