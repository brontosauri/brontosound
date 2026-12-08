# Upgrades

Brontosound's code handles the data of its own release only. When it starts, before it serves anything, it brings an
instance's data there, the way Nextcloud's migrations and repair steps do: first the database's migrations, then the
upgrade steps of its files. One that fails stops Brontosound: fix it and restart, and it runs again. The log shows
each, prefixed `Database:` or `Files:`.

Operators: back up `data/` before upgrading.

## Migrations

The database's schema is its migrations', [src/lib/db/migrations/](../src/lib/db/migrations), which TypeORM runs in timestamp
order and lists in the `migrations` table; each runs in a transaction.

- Change an entity, then write its migration: `npm run -s generate-migration <Name>` diffs the entities against the
  schema the migrations make. Review it: a renamed column comes out dropped and added.
- Data the change needs converted goes in the same migration's `up()`, by hand, beside the schema's statements.
- Once released, a migration doesn't change.

Instances made before migrations, with the baseline's schema, record it as run
([adoptMigrations.ts](../src/upgrades/adoptMigrations.ts)).

## Upgrade steps

What a release changes in bands' files (`data/files/`) is a step in [src/upgrades/](../src/upgrades/index.ts).

- A step is a file `<yyyymmdd>-<what>.ts`, whose default export is an async function. Steps run in name order, after the
  migrations; `data/upgrades.json` lists those an instance went through.
- New data, without `data/upgrades.json`, is already in the release's shape: every step is listed as done, none runs.
- A step brings the previous release's files to this one's, and does nothing to files that are already there. Once
  released, it doesn't change.
- Once every instance has run a step, delete it. The code stays about today's data.
