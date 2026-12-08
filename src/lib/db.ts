import "reflect-metadata"
import { DataSource, type Repository, type EntityTarget, type ObjectLiteral } from "typeorm"
import { Song, SongFolder, SongTag } from "$lib/dbEntities/song"
import { LiveGig, LiveGigInteraction, LiveVenue, LiveVenueLink, LiveVenueLocation } from "./dbEntities/live";
import { ApiToken, HerdInvite, PasswordLink, User, UserAccount } from "./dbEntities/user";
import { Contact } from "./dbEntities/contacts";
import { BacklineLink } from "./dbEntities/backline";
import { Band, Invite, InviteLink, Membership } from "./dbEntities/band";
import { HerdSettings } from "./dbEntities/herd";
import { Picture } from "./dbEntities/picture";
import { ProfileReport } from "./dbEntities/report";
import { LegalVersion } from "./dbEntities/legal";

class TypeOrm {
  private static instance: Promise<DataSource> | null = null;

  private constructor() {
    // Private constructor to prevent external instantiation
  }

  public static getDb(): Promise<DataSource> {
    if (!TypeOrm.instance) {
      TypeOrm.instance = new DataSource({
          type: "better-sqlite3",
          database: `${process.env.BRONTOSOUND_DATA_DIR ?? 'data'}/database/database.sqlite`, // as in server/config.ts, which the browser can't import
          entities: [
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
            BacklineLink,
          ],
          synchronize: true,
          logging: false,
      })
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
