# Upgrade steps

Brontosound's code handles the data of its own release only. What a new release changes in an instance's existing data
(files in `data/files/`, rows in the database; its schema follows the entities by itself) is done once, by an upgrade
step, the way Nextcloud's repair steps and Rails' data migrations do it.

- A step is a file in [src/upgrades/](../src/upgrades/index.ts), `<yyyymmdd>-<what>.ts`, whose default export is an
  async function. Steps run in name order when Brontosound starts, before it serves anything; `data/upgrades.json`
  lists those an instance went through. A step that fails stops Brontosound: fix it and restart, and it runs again.
- New data, without `data/upgrades.json`, is already in the release's shape: every step is listed as done, none runs.
- A step brings the previous release's data to this one's, and does nothing to data that is already there. Once
  released, it doesn't change.
- Once every instance has run a step, delete it. The code stays about today's data.

Operators: back up `data/` before upgrading.
