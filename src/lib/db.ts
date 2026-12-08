import "reflect-metadata"
import { DataSource, type Repository, type EntityTarget, type Logger, type MigrationInterface, type ObjectLiteral } from "typeorm"
import { Song, SongFolder, SongTag } from "./dbEntities/song"
import { LiveGig, LiveGigInteraction, LiveVenue, LiveVenueLink, LiveVenueLocation } from "./dbEntities/live";
import { ApiToken, HerdInvite, PasswordLink, User, UserAccount } from "./dbEntities/user";
import { Contact } from "./dbEntities/contacts";
import { Band, Invite, InviteLink, Membership } from "./dbEntities/band";
import { HerdSettings } from "./dbEntities/herd";
import { Picture } from "./dbEntities/picture";
import { ProfileReport } from "./dbEntities/report";
import { LegalVersion } from "./dbEntities/legal";

const entities = [
  HerdSettings,
  Picture,
  ProfileReport,
  LegalVersion,
  User,
  UserAccount,
  PasswordLink,
  ApiToken,
  HerdInvite,
  Band,
  Membership,
  Invite,
  InviteLink,
  Song,
  SongTag,
  SongFolder,
  Contact,
  LiveVenue,
  LiveVenueLocation,
  LiveVenueLink,
  LiveGig,
  LiveGigInteraction,
];

// The schema's history (docs/upgrades.md): src/lib/migrations/<timestamp>-<Name>.ts, each default-exporting its class
const migrations = Object.values(
  import.meta.glob<new () => MigrationInterface>('./migrations/*.ts', { eager: true, import: 'default' })
);

// TypeORM's logs about migrations: which ran, which failed. Queries aren't logged
const logger: Logger = {
  logSchemaBuild: (message: string) => console.info(`Database: ${message}`),
  logMigration: (message: string) => console.error(`Database: ${message}`),
  logQuery: () => {},
  logQueryError: () => {},
  logQuerySlow: () => {},
  log: () => {},
};

/** The database at `path`, its schema as its migrations left it */
export function dataSource(path: string): DataSource {
  return new DataSource({ type: "better-sqlite3", database: path, entities, migrations, logger });
}

class TypeOrm {
  private static instance: Promise<DataSource> | null = null;

  private constructor() {
    // Private constructor to prevent external instantiation
  }

  public static getDb(): Promise<DataSource> {
    if (!TypeOrm.instance) {
      const path = `${process.env.BRONTOSOUND_DATA_DIR ?? 'data'}/database/database.sqlite`; // as in server/config.ts, which the browser can't import
      TypeOrm.instance = dataSource(path)
        .initialize()
        .then((fulfilled) => {
          console.info('Data Source has been initialized!');
          return fulfilled;
        });
    }
    return TypeOrm.instance;
  }

  public static async getRepository<Type extends ObjectLiteral>(target: EntityTarget<Type>): Promise<Repository<Type>> {
      const db = await TypeOrm.getDb();
      return db.getRepository(target);
  }
}
export default TypeOrm;
