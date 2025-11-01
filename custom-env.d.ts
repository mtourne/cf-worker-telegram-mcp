// Custom environment variable declarations
// Extends the auto-generated Cloudflare.Env interface
declare namespace Cloudflare {
	interface Env {
		// Telegram API credentials (from secrets in production, .dev.vars in development)
		TELEGRAM_API_ID: string;
		TELEGRAM_API_HASH: string;
		TELEGRAM_PHONE: string;
	}
}
