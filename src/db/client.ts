import { drizzle } from "drizzle-orm/durable-sqlite";
import * as schema from "./schema";

export function createDb(storage: DurableObjectStorage) {
	// Use native SQL API to create tables (Drizzle doesn't handle schema creation in DO)
	try {
		storage.sql.exec(`
			CREATE TABLE IF NOT EXISTS sessions (
				id INTEGER PRIMARY KEY AUTOINCREMENT,
				session_string TEXT,
				auth_state TEXT NOT NULL DEFAULT 'unauthenticated',
				phone_number TEXT,
				created_at INTEGER NOT NULL,
				updated_at INTEGER NOT NULL
			)
		`);
	} catch (error) {
		// Table might already exist, that's okay
		console.log("Error creating table (may already exist):", error);
	}

	// Return Drizzle ORM instance for type-safe queries
	return drizzle(storage, { schema });
}

export type DB = ReturnType<typeof createDb>;
