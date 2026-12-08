import { Entity, Column, OneToOne, OneToMany, ManyToOne, JoinColumn } from "typeorm"
import { User, UserCreatedEntity } from "./user"
import { Contact } from "./contacts"
import { Location, LocationLink } from "./location"
import { Band } from "./band"
import type { CurrencyCode } from "$lib/currencyCodes"

@Entity()
export class LiveVenue extends UserCreatedEntity {
    @ManyToOne(() => Band, { nullable: false, onDelete: 'CASCADE' })
    band: Band

    @Column({ type: 'varchar'})
    name: string

    @OneToOne(() => LiveVenueLocation, liveVenueLocation => liveVenueLocation.venue, {nullable: true, cascade: true, eager: true})
    @JoinColumn()
    location?: LiveVenueLocation

    @Column({ type: 'varchar', default: ""})
    note: string

    @OneToMany(() => LiveVenueLink, link => link.venue, {cascade: true, eager: true})
    links?: LiveVenueLink[]

    @OneToMany(() => LiveGig, gig => gig.venue)
    gigs?: LiveGig[]
}

export enum LiveVenueLinkSource {
    MANUAL = 'MANUAL',
    README = 'README',
    /** Found with the venue's place; replaced when it changes */
    MAPS_PROVIDER = 'MAPS_PROVIDER',
}

@Entity()
export class LiveVenueLink extends LocationLink {
    @Column({type: 'boolean', default: false})
    hidden?: boolean = false

    // GOOGLE_MAPS: links found before other maps providers, which upgrade step 20261208-maps-provider-links makes
    // MAPS_PROVIDER. Drop it once every instance ran the step: until then the column's CHECK must allow it
    @Column({ type: 'simple-enum', enum: [...Object.values(LiveVenueLinkSource), 'GOOGLE_MAPS'] })
    source: LiveVenueLinkSource

    @ManyToOne(() => LiveVenue, venue => venue.links, { onDelete: 'CASCADE' })
    venue: LiveVenue
}

@Entity()
export class LiveVenueLocation extends Location {
    @OneToOne(() => LiveVenue, venue => venue.location)
    venue: LiveVenue
}

export enum LiveGigStatus {
    NEW = 'NEW',
    WAITING_VENUE = 'WAITING_VENUE',
    WAITING_BAND = 'WAITING_BAND',
    CONFIRMED = 'CONFIRMED',
    CANCELED = 'CANCELED',
    WAITING_PAYMENT = 'WAITING_PAYMENT',
    COMPLETE = 'COMPLETE',
}

export interface MoneyAmount {
    amount: number,
    currency: CurrencyCode,
}

@Entity()
export class LiveGig extends UserCreatedEntity {
    // Also its venue's: kept here so the band's gigs are found without their venues
    @ManyToOne(() => Band, { nullable: false, onDelete: 'CASCADE' })
    band: Band

    @Column({ type: 'varchar'})
    name: string

    @Column({ type: 'simple-enum', enum: LiveGigStatus})
    status: LiveGigStatus

    @Column({ type: 'datetime'})
    date: Date

    @Column({ type: 'varchar', nullable: true})
    note: string

    @ManyToOne(() => LiveVenue, venue => venue.gigs, { onDelete: 'CASCADE' })
    venue: LiveVenue

    @OneToMany(() => LiveGigInteraction, interaction => interaction.gig)
    interactions: LiveGigInteraction[]

    // Named as their columns were: renaming a column would drop its data
    @Column({ name: 'proposedCachet', type: 'json', nullable: true})
    proposedFee: MoneyAmount | null

    @Column({ name: 'agreedCachet', type: 'json', nullable: true})
    agreedFee: MoneyAmount | null

    @Column({ name: 'ReceivedCachet', type: 'json', nullable: true})
    receivedFee: MoneyAmount | null
}

export enum InteractionSender {
    VENUE = 'VENUE',
    BAND = 'BAND'
}

@Entity()
export class LiveGigInteraction extends UserCreatedEntity {
    @Column({ type: 'datetime'})
    date: Date

    @Column({ type: 'varchar', nullable: true})
    note: string

    @ManyToOne(() => LiveGig, gig => gig.interactions, { onDelete: 'CASCADE' })
    gig: LiveGig

    @Column({ type: 'simple-enum', enum: InteractionSender })
    from: InteractionSender

    @ManyToOne(() => User, { nullable: true })
    bandUser: User

    @ManyToOne(() => Contact, { nullable: true })
    venueContact: Contact
}
