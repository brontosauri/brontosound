import { LiveGigStatus } from '../db/entities/live';

export const GIG_STATUS_NAMES: Record<LiveGigStatus, string> = {
    [LiveGigStatus.NEW]: '💪 We are going to ask them',
    [LiveGigStatus.WAITING_VENUE]: '⌛ Proposed, waiting for venue',
    [LiveGigStatus.WAITING_BAND]: '❗ Proposed, waiting for us',
    [LiveGigStatus.CONFIRMED]: '🤝🏻 Confirmed',
    [LiveGigStatus.CANCELED]: '❌ Canceled',
    [LiveGigStatus.WAITING_PAYMENT]: '🫰🏻 Waiting for payment',
    [LiveGigStatus.COMPLETE]: '✅ Complete',
};

/** The statuses, as a select's items */
export const GIG_STATUS_ITEMS = Object.values(LiveGigStatus).map(status => ({ value: status, name: GIG_STATUS_NAMES[status] }));

export interface PursuitColumn {
    statuses: LiveGigStatus[]; // its gigs': a gig dropped there takes the first
    needsUs?: boolean; // its gigs wait on the band
}

/** The Gig pursuit board, in pipeline order */
export const PURSUIT_COLUMNS: PursuitColumn[] = [
    { statuses: [LiveGigStatus.NEW] },
    { statuses: [LiveGigStatus.WAITING_VENUE] },
    { statuses: [LiveGigStatus.WAITING_BAND], needsUs: true },
    { statuses: [LiveGigStatus.CONFIRMED, LiveGigStatus.WAITING_PAYMENT] },
];

/** Gigs in pursuit: those on the board */
export const IN_PURSUIT = PURSUIT_COLUMNS.flatMap(column => column.statuses);
