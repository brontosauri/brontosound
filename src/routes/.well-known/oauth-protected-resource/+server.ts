import { json } from '@sveltejs/kit';
import { protectedResourceMetadata } from '$lib/server/auth/oauth/metadata';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => json(protectedResourceMetadata(url.origin));
