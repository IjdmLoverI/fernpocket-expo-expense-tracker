# Optional cloud sync (Supabase)

Fernpocket is offline first: the SQLite database on the device is the source of truth and
the app never needs a network connection. Sync is an adapter that is **off by default**.
With `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` unset the app uses
`offlineSync`, which does nothing, and Settings → Data shows "Cloud sync: Off".

## How it works

`src/features/sync/supabaseSync.ts` talks to Supabase's REST API (PostgREST) with plain
`fetch`, so there is no extra SDK in the bundle.

- Every synced table has `updated_at` and a `deleted_at` tombstone column. Deletes in the
  app are soft deletes, so they travel like any other change.
- **Pull**: the server numbers every write with `sync_seq`. The device fetches the rows above
  the last number it has seen, page by page, and upserts them locally only when their
  `updated_at` is newer than the local copy (last write wins). An offline edit that arrives
  late still gets a new number, so other devices do not miss it.
- **Push**: local rows changed since the last push are upserted with
  `Prefer: resolution=merge-duplicates`.
- Watermarks live in the local `sync_state` table (migrations 3 and 4).
- `photo_uri` is never uploaded: it points into the device's file system. Receipt photos
  would need Supabase Storage, which is out of scope for the demo.

Tables sync in dependency order: wallets, categories, transactions, budgets,
recurring_rules. The unit tests (`src/features/sync/__tests__`) run two in-memory devices
against a fake PostgREST to check push, pull, late edits and conflict handling. The adapter has
not been run against a live Supabase project.

## Server setup

**Sign-in is not included.** The app has no sign-in screen, so with only the two variables set
the server rejects every request. Step 4 is work you have to do before sync can run.

1. Create a Supabase project (free tier is enough) and enable email sign-in.
2. Run the SQL below in the SQL editor.
3. Put the project URL and the **anon** key into `.env` as `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The anon key is public by design; row level security
   is what protects the data.
4. Wire a sign-in screen and pass the session's access token through `getAccessToken` in
   `src/features/bootstrap.ts`. Until then requests go out with the anon key and row
   level security keeps them out, which is the safe failure mode.

```sql
create table wallets (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, currency text not null, icon text not null, color text not null,
  opening_balance_minor bigint not null default 0, archived int not null default 0,
  sort_order int not null default 0,
  created_at text not null, updated_at text not null, deleted_at text,
  primary key (user_id, id)
);

create table categories (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null, kind text not null, icon text not null, color text not null,
  sort_order int not null default 0,
  created_at text not null, updated_at text not null, deleted_at text,
  primary key (user_id, id)
);

create table transactions (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  wallet_id text not null, category_id text, kind text not null,
  amount_minor bigint not null, currency text not null, occurred_on text not null,
  note text not null default '', merchant text, recurring_rule_id text,
  search_text text not null default '',
  created_at text not null, updated_at text not null, deleted_at text,
  primary key (user_id, id)
);

create table budgets (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  category_id text, currency text not null, limit_minor bigint not null,
  alert_threshold int not null default 80,
  created_at text not null, updated_at text not null, deleted_at text,
  primary key (user_id, id)
);

create table recurring_rules (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  wallet_id text not null, category_id text, kind text not null, amount_minor bigint not null,
  note text not null default '', frequency text not null, interval_count int not null default 1,
  start_date text not null, end_date text, last_generated_on text, paused int not null default 0,
  created_at text not null, updated_at text not null, deleted_at text,
  primary key (user_id, id)
);

create sequence sync_seq;

-- The lock makes one user's writes commit in the order of their numbers.
create function set_sync_seq() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  new.sync_seq := nextval('public.sync_seq');
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['wallets', 'categories', 'transactions', 'budgets', 'recurring_rules'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format('alter table %I add column sync_seq bigint not null', t);
    execute format('create trigger set_sync_seq before insert or update on %I for each row execute function set_sync_seq()', t);
    execute format('create index on %I (user_id, sync_seq)', t);
  end loop;
end $$;
```

The primary key is `(user_id, id)` because default categories use the same ids
(`cat-groceries`, ...) in every install. The client upserts with `on_conflict=user_id,id`;
`user_id` is filled by its `auth.uid()` default, so the app never sends it.

Timestamps are stored as ISO strings to match the client byte for byte, which keeps the
"newer than the local copy" comparison exact.

## Limits

- Last write wins per row. Two people editing the same transaction offline keep the later
  edit; there is no field-level merge.
- `updated_at` is the device's own clock, so a device with a wrong clock can win or lose a
  conflict it should not.
- Two devices that both have a recurring rule each add its due payments when they are opened.
  If neither has synced since, the payment appears twice and one copy has to be deleted by hand.
- Default categories share ids (`cat-groceries`, ...) across installs, which is what lets a
  second device line up with the first; the composite key keeps different users apart.
- No background sync: it runs when the user taps "Sync now". Hooking it to app start or
  `expo-background-task` is a small follow-up.
