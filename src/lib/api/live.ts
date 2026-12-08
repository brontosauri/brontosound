import { z } from 'zod';
import { CurrencyCode } from '$lib/bands/currencyCodes';
import { InteractionSender, LiveGigStatus, LiveVenueLinkSource } from '$lib/db/entities/live';
import { LocationLinkType } from '$lib/db/entities/location';
import { safeUrl } from '$lib/urls';

// Live in the API: the band's venues, and its gigs at them, each with the interactions that won it

const Name = z.string().trim().min(1).max(500);
const Note = z.string().max(10_000);
const When = z.iso.datetime({ offset: true });

/** What a resource refers to, named */
const Reference = z.object({ id: z.number().int(), name: z.string() });

/** A part of an address a map may not know */
const AddressPart = z.string().trim().max(500).nullable().default(null);

export const Location = z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    formattedAddress: z.string().trim().max(1000).describe('The whole address, in one line'),
    poiName: AddressPart.describe("The place's name, when it has one"),
    googlemapsPlaceId: AddressPart.describe('Its place on Google Maps, when found there'),
    street: AddressPart,
    streetNumber: AddressPart,
    city: AddressPart,
    postalCode: AddressPart,
    country: AddressPart,
}).meta({ id: 'Location', description: 'Where a venue is, as found on a map' });

/** Links whose value is a web address */
const WEB_LINKS: LocationLinkType[] = [
    LocationLinkType.WEBSITE,
    LocationLinkType.GOOGLE_MAPS_URL,
    LocationLinkType.OPENSTREETMAP_URL,
    LocationLinkType.HERE_WEGO_URL,
];

const linkFields = {
    type: z.enum(LocationLinkType),
    value: z.string().trim().min(1).max(2000),
};

type LinkFields = { type: LocationLinkType, value: string };

function isWebAddressIfNeeded(link: LinkFields): boolean {
    if (!WEB_LINKS.includes(link.type)) return true;
    return safeUrl(link.value) !== undefined;
}

export const PlaceLink = z.object(linkFields)
    .refine(isWebAddressIfNeeded, { message: 'Not a web address', path: ['value'] })
    .meta({ id: 'PlaceLink', description: "A way to reach a place: its website, phone, page on a map…" });

export const Place = z.object({
    location: Location,
    links: z.array(PlaceLink).max(20).describe('Found with it'),
}).meta({ id: 'Place', description: 'A place found on a map' });

export const VenueLink = z.object({
    id: z.number().int(),
    ...linkFields,
    source: z.enum(LiveVenueLinkSource).describe('MAPS_PROVIDER: found with its place'),
}).meta({ id: 'VenueLink' });

export const Venue = z.object({
    id: z.number().int(),
    name: z.string(),
    note: z.string(),
    location: Location.nullable().describe('Once found on a map'),
    links: z.array(VenueLink),
    added: z.iso.datetime(),
}).meta({ id: 'Venue' });

export const NewVenue = z.object({
    name: Name,
    note: Note.default(''),
}).meta({ id: 'NewVenue' });

export const VenueChanges = z.object({ name: Name, note: Note }).partial().meta({ id: 'VenueChanges' });

export const Interaction = z.object({
    id: z.number().int(),
    date: When,
    from: z.enum(InteractionSender).describe('Who reached out'),
    note: z.string(),
    author: Reference.nullable().describe('Who posted it'),
    added: z.iso.datetime(),
}).meta({ id: 'Interaction', description: 'A step towards the gig: a message, a call, a meeting…' });

export const NewInteraction = z.object({
    date: When,
    from: z.enum(InteractionSender),
    note: Note.trim().min(1),
}).meta({ id: 'NewInteraction' });

const GigStatus = z.enum(LiveGigStatus);

const Money = z.object({
    amount: z.number().nonnegative(),
    currency: z.enum(CurrencyCode),
}).meta({ id: 'Money' });

export const Gig = z.object({
    id: z.number().int(),
    venue: Reference,
    name: z.string(),
    status: GigStatus,
    date: When,
    note: z.string(),
    proposedFee: Money.nullable().describe('What the band asked for'),
    agreedFee: Money.nullable(),
    receivedFee: Money.nullable(),
    interactions: z.array(Interaction).describe('By date'),
    added: z.iso.datetime(),
}).meta({ id: 'Gig' });

const gigFields = {
    venue: z.number().int().positive().describe("The venue's id"),
    name: Name,
    status: GigStatus,
    date: When,
    note: Note,
    proposedFee: Money.nullable(),
    agreedFee: Money.nullable(),
    receivedFee: Money.nullable(),
};

export const NewGig = z.object({
    ...gigFields,
    note: Note.default(''),
    proposedFee: Money.nullable().default(null),
    agreedFee: Money.nullable().default(null),
    receivedFee: Money.nullable().default(null),
}).meta({ id: 'NewGig' });

export const GigChanges = z.object(gigFields).partial().meta({ id: 'GigChanges' });

export type Location = z.infer<typeof Location>;
/** As a map search finds it: the address parts it lacks may be left out */
export type Place = z.input<typeof Place>;
export type VenueLink = z.infer<typeof VenueLink>;
export type Venue = z.infer<typeof Venue>;
export type NewVenue = z.infer<typeof NewVenue>;
export type VenueChanges = z.infer<typeof VenueChanges>;
export type Interaction = z.infer<typeof Interaction>;
export type NewInteraction = z.infer<typeof NewInteraction>;
export type Money = z.infer<typeof Money>;
export type Gig = z.infer<typeof Gig>;
export type NewGig = z.infer<typeof NewGig>;
export type GigChanges = z.infer<typeof GigChanges>;
