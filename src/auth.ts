import Credentials from "@auth/core/providers/credentials";
import Google from "@auth/core/providers/google";
import { SvelteKitAuth } from "@auth/sveltekit";
import { authenticateWithPassword, findOrLinkUser, findUserByAccount } from "$lib/server/auth/signIn";
import { findActiveUser, normalizeEmail } from "$lib/server/users";
import { joinWithGoogle } from "$lib/server/auth/registration";
import { instanceConfig } from "$lib/server/instanceConfig";
import { googleClient } from "$lib/server/herd/herdSettings";
import type { User as BrontoUser } from "$lib/db/entities/user";

declare module "@auth/core/jwt" {
    interface JWT {
        // Brontosound User.id and User.sessionVersion, set at sign-in
        userId?: number
        sessionVersion?: number
        provider?: string // how they signed in: 'credentials' or 'google'
    }
}

declare module "@auth/core/types" {
    interface Session {
        provider?: string
    }
}

// Configured per request, as config/config.json only exists once set up, and herd admins turn Google on and off
export const { handle, signIn, signOut } = SvelteKitAuth(async () => ({
    secret: instanceConfig().authSecret,
    providers: [
        ...(googleClient() ? [Google(googleClient()!)] : []),
        Credentials({
            credentials: { email: {}, password: {}, code: {} }, // code: two-step verification, when the user has it
            async authorize({ email, password, code }) {
                if (typeof email !== 'string' || typeof password !== 'string') {
                    return null;
                }
                const user = await authenticateWithPassword(email, password, typeof code === 'string' ? code : '');
                return user ? { id: String(user.id), email: user.email, name: user.name } : null;
            },
        }),
    ],
    pages: { signIn: '/signin', error: '/signin' },
    callbacks: {
        // Google sign-in is allowed if the account is linked, or its verified email matches a user (it then gets linked),
        // or if the herd lets new people join with Google (it then creates the account)
        async signIn({ account, profile }) {
            if (account?.provider === 'credentials') {
                return true;
            }
            if (account?.provider !== 'google' || !profile?.email || !profile.email_verified) {
                return false;
            }
            const email = normalizeEmail(profile.email);
            return !!await findOrLinkUser('google', account.providerAccountId, email)
                || await joinWithGoogle(email, profile.name ?? '', account.providerAccountId);
        },
        // Runs at sign-in (`account` set) and on every session read. Returning null clears the session cookie: done
        // when the user is gone or was signed out everywhere (sessionVersion bumped), and for tokens without userId
        async jwt({ token, user, account }) {
            let brontoUser: BrontoUser | null = null;
            if (!account) {
                if (token.userId) brontoUser = await findActiveUser(token.userId);
            } else if (account.provider === 'credentials') {
                brontoUser = await findActiveUser(Number(user.id));
            } else {
                brontoUser = await findUserByAccount(account.provider, account.providerAccountId);
            }
            if (!brontoUser || (!account && brontoUser.sessionVersion !== token.sessionVersion)) {
                return null;
            }
            token.userId = brontoUser.id;
            token.sessionVersion = brontoUser.sessionVersion;
            if (account) token.provider = account.provider;
            return token;
        },
        session({ session, token }) {
            session.user.id = token.userId?.toString() ?? '';
            session.provider = token.provider;
            return session;
        },
    },
    trustHost: true,
}))
