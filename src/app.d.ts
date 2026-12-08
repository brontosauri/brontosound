import "reflect-metadata" // Needed by TypeORM
import type { Access } from "$lib/server/http/access"

// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			access: Access // who calls and what they may do (src/lib/server/http/access.ts)
		}
		// interface PageData {}
		// interface Platform {}
	}
}

export {};
