// Extend the Cloudflare.Env interface with our custom environment variables
declare namespace Cloudflare {
	interface Env {
		// Telegram API credentials (from secrets)
		TELEGRAM_API_ID: string;
		TELEGRAM_API_HASH: string;
		TELEGRAM_PHONE: string;
	}
}

export {};
