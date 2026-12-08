// Writes the migration of what the entities changed in the schema since the last migration (docs/upgrades.md):
// src/lib/db/migrations/<timestamp>-<Name>.ts. Data the change needs converted, write into its up() by hand
//   npm run -s generate-migration <Name>
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';

const name = process.argv[2];
if (!/^[A-Z][A-Za-z0-9]*$/.test(name ?? '')) {
	console.error('Name the migration in PascalCase: npm run -s generate-migration <Name>');
	process.exit(1);
}

const { upQueries, downQueries } = await schemaChanges();
if (upQueries.length === 0) {
	console.error('The schema matches the entities: no migration to write.');
	process.exit(0);
}
const timestamp = Date.now();
const file = `src/lib/db/migrations/${timestamp}-${name}.ts`;
await writeFile(file, migration(`${name}${timestamp}`, upQueries, downQueries.reverse()));
console.error(`Wrote ${file}.`);

/** What the entities change in the schema the migrations make, on an empty database */
async function schemaChanges() {
	// The app's own Vite loads the entities, as the server does: their decorators need its TypeScript settings
	const vite = await createServer({ appType: 'custom', server: { middlewareMode: true }, logLevel: 'error' });
	const { dataSource } = await vite.ssrLoadModule('/src/lib/db/index.ts');
	const folder = await mkdtemp(path.join(tmpdir(), 'brontosound-migration-'));
	const db = await dataSource(`${folder}/database.sqlite`).initialize();
	try {
		await db.runMigrations();
		return await db.driver.createSchemaBuilder().log();
	} finally {
		await db.destroy();
		await rm(folder, { recursive: true });
		await vite.close();
	}
}

function migration(className, upQueries, downQueries) {
	return `import type { MigrationInterface, QueryRunner } from 'typeorm';

export default class ${className} implements MigrationInterface {
    name = '${className}';

    public async up(queryRunner: QueryRunner): Promise<void> {
${upQueries.map(statement).join('\n')}
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
${downQueries.map(statement).join('\n')}
    }
}
`;
}

function statement({ query, parameters }) {
	const sql = query.replace(/[`\\$]/g, character => `\\${character}`);
	const args = parameters?.length ? `, ${JSON.stringify(parameters)}` : '';
	return `        await queryRunner.query(\`${sql}\`${args});`;
}
