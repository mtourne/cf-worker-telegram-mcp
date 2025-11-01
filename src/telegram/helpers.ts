import type { Api } from "telegram/tl";
import type { TelegramClient } from "telegram";

/**
 * Format a Telegram entity (User, Chat, Channel) into a consistent object
 */
export function formatEntity(entity: any): {
	id: string;
	name: string;
	type: string;
	username?: string;
	phone?: string;
} {
	let type = "unknown";
	let name = "Unknown";
	let username: string | undefined;
	let phone: string | undefined;

	if (entity.className === "User") {
		type = "user";
		name = [entity.firstName, entity.lastName].filter(Boolean).join(" ");
		username = entity.username;
		phone = entity.phone;
	} else if (entity.className === "Chat") {
		type = "group";
		name = entity.title;
	} else if (entity.className === "Channel") {
		type = entity.megagroup ? "supergroup" : "channel";
		name = entity.title;
		username = entity.username;
	}

	return {
		id: entity.id?.toString() || "0",
		name,
		type,
		...(username && { username }),
		...(phone && { phone }),
	};
}

/**
 * Format a message into a consistent object
 */
export function formatMessage(message: any): {
	id: number;
	date: string;
	text: string;
	from_id?: string;
	media_type?: string;
} {
	return {
		id: message.id,
		date: new Date(message.date * 1000).toISOString(),
		text: message.message || "[Media or empty message]",
		...(message.fromId && { from_id: message.fromId.userId?.toString() }),
		...(message.media && { media_type: message.media.className }),
	};
}

/**
 * Get sender name from a message
 */
export async function getSenderName(
	client: TelegramClient,
	message: any,
): Promise<string> {
	try {
		if (message.fromId?.userId) {
			const user = await client.getEntity(message.fromId.userId);
			if (user.className === "User") {
				return [user.firstName, user.lastName].filter(Boolean).join(" ");
			}
		}
		return "Unknown";
	} catch {
		return "Unknown";
	}
}

/**
 * Parse a date string to timestamp (seconds)
 */
export function parseDate(dateStr: string): number {
	const date = new Date(dateStr);
	return Math.floor(date.getTime() / 1000);
}

/**
 * Normalize a chat/user ID - accepts int, string int, or username
 */
export function normalizeId(id: string | number): string | number {
	if (typeof id === "number") return id;
	if (typeof id === "string") {
		// Check if it's a numeric string
		const parsed = Number.parseInt(id, 10);
		if (!Number.isNaN(parsed)) return parsed;
		// It's a username
		return id.replace(/^@/, "");
	}
	return id;
}

/**
 * Normalize an array of IDs
 */
export function normalizeIds(ids: (string | number)[]): (string | number)[] {
	return ids.map(normalizeId);
}

/**
 * Format error message with error code
 */
export function formatError(
	category: string,
	funcName: string,
	error: any,
): string {
	const errorCode = `${category}-ERR-${(hashString(funcName) % 1000).toString().padStart(3, "0")}`;

	// Handle AUTH_KEY_UNREGISTERED specifically
	if (
		error?.errorMessage === "AUTH_KEY_UNREGISTERED" ||
		error?.message?.includes("AUTH_KEY_UNREGISTERED")
	) {
		return `Error ${errorCode}: Session expired or invalid. Please re-authenticate by visiting the auth UI. The invalid session has been cleared.`;
	}

	const message = error?.message || String(error);
	return `Error ${errorCode}: ${message}`;
}

/**
 * Simple string hash function
 */
function hashString(str: string): number {
	let hash = 0;
	for (let i = 0; i < str.length; i++) {
		const char = str.charCodeAt(i);
		hash = (hash << 5) - hash + char;
		hash = hash & hash; // Convert to 32bit integer
	}
	return Math.abs(hash);
}

/**
 * Check if an entity is a channel/supergroup (uses ChannelParticipants API)
 */
export function isChannel(entity: any): boolean {
	return entity.className === "Channel";
}

/**
 * Check if an entity is a regular group (uses Messages API)
 */
export function isGroup(entity: any): boolean {
	return entity.className === "Chat";
}
