import { json } from '@sveltejs/kit';
import { authorizationServerMetadata } from '$lib/server/oauth/metadata';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => json(authorizationServerMetadata(url.origin));
