import type { MigrationInterface, QueryRunner } from 'typeorm';

export default class PublicApi1796803063601 implements MigrationInterface {
    name = 'PublicApi1796803063601';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Backline signs in with OAuth, where it had links of its own: they go, and each Backline signs in again
        await queryRunner.query(`DROP TABLE "backline_link"`);
        // Links Google Maps found, before other maps providers, are the maps provider's like any other
        await queryRunner.query(`UPDATE "live_venue_link" SET "source" = 'MAPS_PROVIDER' WHERE "source" = 'GOOGLE_MAPS'`);
        // Avatars and logos keep their picture's id, where they kept its URL, /pictures/<id>
        await queryRunner.query(`UPDATE "user" SET "avatar" = substr("avatar", 11) WHERE "avatar" LIKE '/pictures/%'`);
        await queryRunner.query(`UPDATE "band" SET "logo" = substr("logo", 11) WHERE "logo" LIKE '/pictures/%'`);

        await queryRunner.query(`CREATE TABLE "api_token" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "name" varchar NOT NULL, "client" varchar, "scopes" text NOT NULL, "tokenHash" varchar NOT NULL, "lastUsedDate" datetime, "createdById" integer, "lastModifiedById" integer, CONSTRAINT "UQ_b8d5076cd3f3572829943b3f8ad" UNIQUE ("tokenHash"))`);
        await queryRunner.query(`CREATE TABLE "temporary_song" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "artist" varchar NOT NULL, "title" varchar NOT NULL, "storedDirName" varchar NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "pinnedDocument" varchar, "pinnedAudio" varchar, "bandId" integer NOT NULL, CONSTRAINT "FK_c5f6af523539feec4cabf630f19" FOREIGN KEY ("bandId") REFERENCES "band" ("id") ON DELETE CASCADE ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_song"("id", "artist", "title", "storedDirName", "creationDate", "pinnedDocument", "pinnedAudio", "bandId") SELECT "id", "artist", "title", "storedDirName", "creationDate", "pinnedDocument", "pinnedAudio", "bandId" FROM "song"`);
        await queryRunner.query(`DROP TABLE "song"`);
        await queryRunner.query(`ALTER TABLE "temporary_song" RENAME TO "song"`);
        await queryRunner.query(`CREATE TABLE "temporary_live_venue_link" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "type" varchar CHECK( "type" IN ('GOOGLE_MAPS_URL','OPENSTREETMAP_URL','HERE_WEGO_URL','WEBSITE','FACEBOOK','INSTAGRAM','YOUTUBE','PHONE_NUMBER','EMAIL') ) NOT NULL, "customLabel" varchar, "value" varchar NOT NULL, "note" varchar, "hidden" boolean NOT NULL DEFAULT (0), "source" varchar CHECK( "source" IN ('MANUAL','README','MAPS_PROVIDER') ) NOT NULL, "createdById" integer, "lastModifiedById" integer, "venueId" integer, CONSTRAINT "FK_d44211739f2778727e153197403" FOREIGN KEY ("venueId") REFERENCES "live_venue" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_cc209b160b1945c1dfeb4154fdd" FOREIGN KEY ("lastModifiedById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_83ebcda894fd4e6e182ae208cf4" FOREIGN KEY ("createdById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_live_venue_link"("id", "creationDate", "type", "customLabel", "value", "note", "hidden", "source", "createdById", "lastModifiedById", "venueId") SELECT "id", "creationDate", "type", "customLabel", "value", "note", "hidden", "source", "createdById", "lastModifiedById", "venueId" FROM "live_venue_link"`);
        await queryRunner.query(`DROP TABLE "live_venue_link"`);
        await queryRunner.query(`ALTER TABLE "temporary_live_venue_link" RENAME TO "live_venue_link"`);
        await queryRunner.query(`CREATE TABLE "temporary_api_token" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "name" varchar NOT NULL, "client" varchar, "scopes" text NOT NULL, "tokenHash" varchar NOT NULL, "lastUsedDate" datetime, "createdById" integer, "lastModifiedById" integer, CONSTRAINT "UQ_b8d5076cd3f3572829943b3f8ad" UNIQUE ("tokenHash"), CONSTRAINT "FK_4d104f3172f053c6ac943241e6e" FOREIGN KEY ("createdById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_263aeeaa07b3efeb7130885e66a" FOREIGN KEY ("lastModifiedById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "temporary_api_token"("id", "creationDate", "name", "client", "scopes", "tokenHash", "lastUsedDate", "createdById", "lastModifiedById") SELECT "id", "creationDate", "name", "client", "scopes", "tokenHash", "lastUsedDate", "createdById", "lastModifiedById" FROM "api_token"`);
        await queryRunner.query(`DROP TABLE "api_token"`);
        await queryRunner.query(`ALTER TABLE "temporary_api_token" RENAME TO "api_token"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "api_token" RENAME TO "temporary_api_token"`);
        await queryRunner.query(`CREATE TABLE "api_token" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "name" varchar NOT NULL, "client" varchar, "scopes" text NOT NULL, "tokenHash" varchar NOT NULL, "lastUsedDate" datetime, "createdById" integer, "lastModifiedById" integer, CONSTRAINT "UQ_b8d5076cd3f3572829943b3f8ad" UNIQUE ("tokenHash"))`);
        await queryRunner.query(`INSERT INTO "api_token"("id", "creationDate", "name", "client", "scopes", "tokenHash", "lastUsedDate", "createdById", "lastModifiedById") SELECT "id", "creationDate", "name", "client", "scopes", "tokenHash", "lastUsedDate", "createdById", "lastModifiedById" FROM "temporary_api_token"`);
        await queryRunner.query(`DROP TABLE "temporary_api_token"`);
        await queryRunner.query(`ALTER TABLE "live_venue_link" RENAME TO "temporary_live_venue_link"`);
        await queryRunner.query(`CREATE TABLE "live_venue_link" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "type" varchar CHECK( "type" IN ('GOOGLE_MAPS_URL','OPENSTREETMAP_URL','HERE_WEGO_URL','WEBSITE','FACEBOOK','INSTAGRAM','YOUTUBE','PHONE_NUMBER','EMAIL') ) NOT NULL, "customLabel" varchar, "value" varchar NOT NULL, "note" varchar, "hidden" boolean NOT NULL DEFAULT (0), "source" varchar CHECK( "source" IN ('MANUAL','README','MAPS_PROVIDER','GOOGLE_MAPS') ) NOT NULL, "createdById" integer, "lastModifiedById" integer, "venueId" integer, CONSTRAINT "FK_d44211739f2778727e153197403" FOREIGN KEY ("venueId") REFERENCES "live_venue" ("id") ON DELETE CASCADE ON UPDATE NO ACTION, CONSTRAINT "FK_cc209b160b1945c1dfeb4154fdd" FOREIGN KEY ("lastModifiedById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION, CONSTRAINT "FK_83ebcda894fd4e6e182ae208cf4" FOREIGN KEY ("createdById") REFERENCES "user" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "live_venue_link"("id", "creationDate", "type", "customLabel", "value", "note", "hidden", "source", "createdById", "lastModifiedById", "venueId") SELECT "id", "creationDate", "type", "customLabel", "value", "note", "hidden", "source", "createdById", "lastModifiedById", "venueId" FROM "temporary_live_venue_link"`);
        await queryRunner.query(`DROP TABLE "temporary_live_venue_link"`);
        await queryRunner.query(`ALTER TABLE "song" RENAME TO "temporary_song"`);
        await queryRunner.query(`CREATE TABLE "song" ("id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "artist" varchar NOT NULL, "title" varchar NOT NULL, "storedDirName" varchar NOT NULL, "creationDate" datetime NOT NULL DEFAULT (CURRENT_TIMESTAMP), "deleted" boolean NOT NULL, "pinnedDocument" varchar, "pinnedAudio" varchar, "bandId" integer NOT NULL, CONSTRAINT "FK_c5f6af523539feec4cabf630f19" FOREIGN KEY ("bandId") REFERENCES "band" ("id") ON DELETE CASCADE ON UPDATE NO ACTION)`);
        await queryRunner.query(`INSERT INTO "song"("id", "artist", "title", "storedDirName", "creationDate", "pinnedDocument", "pinnedAudio", "bandId") SELECT "id", "artist", "title", "storedDirName", "creationDate", "pinnedDocument", "pinnedAudio", "bandId" FROM "temporary_song"`);
        await queryRunner.query(`DROP TABLE "temporary_song"`);
        await queryRunner.query(`DROP TABLE "api_token"`);
    }
}
