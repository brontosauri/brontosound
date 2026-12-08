import { json } from '@sveltejs/kit';
import { authorizationServerMetadata } from '$lib/server/auth/oauth/metadata';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => json(authorizationServerMetadata(url.origin));
