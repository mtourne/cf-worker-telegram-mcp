import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { createMcpHandler } from "agents/mcp";
import { DurableObject } from "cloudflare:workers";
import { createDb } from "./db/client";
import { TelegramClientWrapper } from "./telegram/client";
import { authHtml } from "./ui/auth";
import { registerChatTools } from "./tools/chats";
import { registerMessageTools } from "./tools/messages";
import { registerMediaTools } from "./tools/media";
import { registerContactTools } from "./tools/contacts";
import { registerAdminTools } from "./tools/admin";
import { registerMiscTools } from "./tools/misc";
import { registerSearchTools } from "./tools/search";

// Durable Object that contains BOTH Telegram session AND MCP server
export class TelegramMCPSession extends DurableObject {
	private db!: ReturnType<typeof createDb>;
	private telegramClient!: TelegramClientWrapper;
	private initialized = false;
	private mcpServer!: McpServer;
	private mcpHandler: any;
	private mediaCache: Map<string, { buffer: Buffer; mimeType: string; timestamp: number }> = new Map();

	constructor(state: DurableObjectState, env: Env) {
		super(state, env);
	}

	async initialize(credentials: {
		TELEGRAM_API_ID: string;
		TELEGRAM_API_HASH: string;
		TELEGRAM_PHONE: string;
	}) {
		if (this.initialized) return;

		this.db = createDb(this.ctx.storage);

		const apiId = Number.parseInt(credentials.TELEGRAM_API_ID, 10);
		const apiHash = credentials.TELEGRAM_API_HASH;
		const phoneNumber = credentials.TELEGRAM_PHONE;

		if (!apiId || !apiHash || !phoneNumber) {
			throw new Error("Missing Telegram credentials in environment");
		}

		this.telegramClient = new TelegramClientWrapper(
			this.db,
			apiId,
			apiHash,
			phoneNumber,
		);

		await this.telegramClient.initialize();

		// Create MCP server and register tools
		this.mcpServer = new McpServer({
			name: "Telegram MCP Server",
			version: "1.0.0",
		});

		// Helper to get the client synchronously (since we're already inside the DO)
		const getClient = () => {
			if (!this.telegramClient) {
				throw new Error("Telegram client not initialized");
			}
			return this.telegramClient.getClient();
		};

		// Helper to store media in cache and return URL
		const storeMedia = (buffer: Buffer, mimeType: string): string => {
			const mediaId = crypto.randomUUID();
			this.mediaCache.set(mediaId, {
				buffer,
				mimeType,
				timestamp: Date.now(),
			});

			// Clean up old media (older than 1 hour)
			const oneHourAgo = Date.now() - 60 * 60 * 1000;
			for (const [id, media] of this.mediaCache.entries()) {
				if (media.timestamp < oneHourAgo) {
					this.mediaCache.delete(id);
				}
			}

			return `/media/${mediaId}`;
		};

		// Register all tools
		registerChatTools(this.mcpServer, getClient);
		registerMessageTools(this.mcpServer, getClient);
		registerMediaTools(this.mcpServer, getClient, storeMedia);
		registerContactTools(this.mcpServer, getClient);
		registerAdminTools(this.mcpServer, getClient);
		registerMiscTools(this.mcpServer, getClient);
		registerSearchTools(this.mcpServer, getClient);

		// Create MCP handler
		this.mcpHandler = createMcpHandler(this.mcpServer, {
			route: "/mcp",
		});

		this.initialized = true;
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		// Root endpoint
		if (url.pathname === "/") {
			return new Response(
				`Telegram MCP Server\n\nEndpoints:\n- /mcp - MCP endpoint\n- Use AUTH_SECRET_PATH for authentication UI`,
				{
					headers: { "Content-Type": "text/plain" },
				},
			);
		}

		// Auth endpoints (rewritten from /{AUTH_SECRET_PATH})
		if (url.pathname === "/auth" && request.method === "GET") {
			return new Response(authHtml, {
				headers: { "Content-Type": "text/html" },
			});
		}

		if (url.pathname === "/auth/status" && request.method === "GET") {
			if (!this.initialized) {
				return new Response(
					JSON.stringify({ state: "unauthenticated" }),
					{ headers: { "Content-Type": "application/json" } },
				);
			}
			const state = await this.telegramClient.getAuthState();
			return new Response(JSON.stringify({ state }), {
				headers: { "Content-Type": "application/json" },
			});
		}

		if (url.pathname === "/auth/start" && request.method === "POST") {
			if (!this.initialized) {
				return new Response(
					JSON.stringify({ error: "Not initialized" }),
					{ status: 500, headers: { "Content-Type": "application/json" } },
				);
			}
			try {
				const result = await this.telegramClient.startAuth();
				return new Response(JSON.stringify(result), {
					headers: { "Content-Type": "application/json" },
				});
			} catch (error: any) {
				return new Response(JSON.stringify({ error: error.message }), {
					status: 400,
					headers: { "Content-Type": "application/json" },
				});
			}
		}

		if (url.pathname === "/auth/verify" && request.method === "POST") {
			if (!this.initialized) {
				return new Response(
					JSON.stringify({ error: "Not initialized" }),
					{ status: 500, headers: { "Content-Type": "application/json" } },
				);
			}
			try {
				const body = (await request.json()) as {
					code: string;
					password?: string;
				};
				await this.telegramClient.submitPhoneCode(body.code, body.password);
				return new Response(JSON.stringify({ success: true }), {
					headers: { "Content-Type": "application/json" },
				});
			} catch (error: any) {
				return new Response(JSON.stringify({ error: error.message }), {
					status: 400,
					headers: { "Content-Type": "application/json" },
				});
			}
		}

		if (url.pathname === "/auth/clear" && request.method === "POST") {
			if (!this.initialized) {
				return new Response(
					JSON.stringify({ error: "Not initialized" }),
					{ status: 500, headers: { "Content-Type": "application/json" } },
				);
			}
			try {
				await this.telegramClient.clearSession();
				return new Response(
					JSON.stringify({ success: true, message: "Session cleared" }),
					{ headers: { "Content-Type": "application/json" } },
				);
			} catch (error: any) {
				return new Response(JSON.stringify({ error: error.message }), {
					status: 500,
					headers: { "Content-Type": "application/json" },
				});
			}
		}

		// Serve cached media
		if (url.pathname.startsWith("/media/")) {
			const mediaId = url.pathname.split("/media/")[1];
			const media = this.mediaCache.get(mediaId);

			if (!media) {
				return new Response("Media not found or expired", { status: 404 });
			}

			return new Response(media.buffer, {
				headers: {
					"Content-Type": media.mimeType,
					"Cache-Control": "public, max-age=3600",
				},
			});
		}

		// Handle MCP requests
		if (url.pathname === "/mcp" || url.pathname.startsWith("/mcp/")) {
			if (!this.initialized || !this.mcpHandler) {
				return new Response("MCP server not initialized", { status: 500 });
			}
			// The createMcpHandler expects env and ctx, we can pass dummy values
			return this.mcpHandler(request, {}, {});
		}

		return new Response("Not found", { status: 404 });
	}
}

// Main worker - handles routing and proxies to Durable Object
export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext) {
		const url = new URL(request.url);

		// Get Durable Object (single global instance)
		const id = env.TELEGRAM_MCP_SESSION.idFromName("global");
		const stub = env.TELEGRAM_MCP_SESSION.get(id);

		// Initialize on first request (only pass serializable values)
		await stub.initialize({
			TELEGRAM_API_ID: env.TELEGRAM_API_ID,
			TELEGRAM_API_HASH: env.TELEGRAM_API_HASH,
			TELEGRAM_PHONE: env.TELEGRAM_PHONE,
		});

		const authPath = `/${env.AUTH_SECRET_PATH}`;

		// Handle auth routes by rewriting the path before forwarding to DO
		if (url.pathname === authPath) {
			const newUrl = new URL(request.url);
			newUrl.pathname = "/auth";
			return stub.fetch(new Request(newUrl.toString(), request));
		}

		if (url.pathname === `${authPath}/status`) {
			const newUrl = new URL(request.url);
			newUrl.pathname = "/auth/status";
			return stub.fetch(new Request(newUrl.toString(), request));
		}

		if (url.pathname === `${authPath}/start`) {
			const newUrl = new URL(request.url);
			newUrl.pathname = "/auth/start";
			return stub.fetch(new Request(newUrl.toString(), request));
		}

		if (url.pathname === `${authPath}/verify`) {
			const newUrl = new URL(request.url);
			newUrl.pathname = "/auth/verify";
			return stub.fetch(new Request(newUrl.toString(), request));
		}

		if (url.pathname === `${authPath}/clear`) {
			const newUrl = new URL(request.url);
			newUrl.pathname = "/auth/clear";
			return stub.fetch(new Request(newUrl.toString(), request));
		}

		// Proxy everything else to the Durable Object
		return stub.fetch(request);
	},
};
