import "reflect-metadata"
import { DataSource, type Repository, type DeepPartial, type EntityTarget, type ObjectLiteral } from "typeorm"
import { Song, SongFolder, SongTag } from "$lib/dbEntities/song"
import { LiveGig, LiveGigInteraction, LiveVenue, LiveVenueLink, LiveVenueLocation } from "./dbEntities/live";
import { HerdInvite, PasswordLink, User, UserAccount, UserCreatedEntity } from "./dbEntities/user";
import { Contact } from "./dbEntities/contacts";
import { BacklineLink } from "./dbEntities/backline";
import { Band, Invite, InviteLink, Membership } from "./dbEntities/band";
import { HerdSettings } from "./dbEntities/herd";
import { Picture } from "./dbEntities/picture";
import { ProfileReport } from "./dbEntities/report";
import { LegalVersion } from "./dbEntities/legal";
import { instanceToPlain, plainToClass, type ClassConstructor } from "class-transformer";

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

export async function saveEntityViaApi<Type>(entityCls: ClassConstructor<Type>, entityObject: Type | DeepPartial<UserCreatedEntity>, endpoint: string): Promise<Type> {
  const body = entityObject instanceof entityCls ? instanceToPlain(entityObject) : entityObject;
  const jsonResponse = await fetchApi(endpoint, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return plainToClass(entityCls, jsonResponse) as Type;
}

/** Client-side fetch of an /api endpoint: returns the parsed JSON, throws with the server's error message */
export async function fetchApi<T = unknown>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  const body = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(body?.message ?? res.statusText);
  return body;
}
