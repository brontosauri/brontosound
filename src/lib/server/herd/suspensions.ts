import { z } from 'zod';
import { herdSettings } from './herdSettings';
import { emailReady, sendEmail } from './mail';

// Suspending a user or band says why (DSA art. 17): admins give a reason, which is emailed and shown in the app

/** An admin's reason, required */
export const SuspensionReason = z.string().trim().min(1, "Say why: they're told").max(500);

/** Tells `to` that `what` ("your account", a band's name) is suspended, and why, when the herd has outgoing email */
export async function emailSuspension(to: (string | null)[], what: string, reason: string): Promise<void> {
    if (!emailReady()) return;
    const { herdName, contactEmail } = herdSettings();
    const appeal = contactEmail ? `write to ${contactEmail}` : 'reply to this email';
    const body = [
        `${herdName}'s admins suspended ${what}.`,
        `Why: ${reason}`,
        `If you disagree, ${appeal}: a person looks at it again.`,
        herdName,
    ].join('\n\n');
    for (const address of to.filter(Boolean) as string[]) {
        await sendEmail(address, `${what[0].toUpperCase()}${what.slice(1)} on ${herdName} is suspended`, body)
            .catch(e => console.error('Emailing a suspension failed:', e));
    }
}
