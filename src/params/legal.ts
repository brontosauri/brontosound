import type { ParamMatcher } from '@sveltejs/kit';
import { LegalDocument } from '$lib/db/entities/legal';

const documents: string[] = Object.values(LegalDocument);

/** `/terms`, `/privacy`: the legal documents */
export const match: ParamMatcher = (param): param is LegalDocument => documents.includes(param);
