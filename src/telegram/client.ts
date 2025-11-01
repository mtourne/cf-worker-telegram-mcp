import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import { Api } from "telegram/tl";
import type { DB } from "../db/client";
import { sessions } from "../db/schema";
import { eq } from "drizzle-orm";

export type AuthState = "unauthenticated" | "awaiting_code" | "authenticated";

export class TelegramClientWrapper {
	private client: TelegramClient | null = null;
	private db: DB;
	private apiId: number;
	private apiHash: string;
	private phoneNumber: string;
	private phoneCodeHash: string | null = null;

	constructor(db: DB, apiId: number, apiHash: string, phoneNumber: string) {
		this.db = db;
		this.apiId = apiId;
		this.apiHash = apiHash;
		this.phoneNumber = phoneNumber;
	}

	async initialize(): Promise<void> {
		// Get or create session record
		let sessionRecord = await this.db.query.sessions.findFirst({
			orderBy: (sessions, { desc }) => [desc(sessions.id)],
		});

		if (!sessionRecord) {
			sessionRecord = (
				await this.db
					.insert(sessions)
					.values({
						sessionString: null,
						authState: "unauthenticated",
						phoneNumber: this.phoneNumber,
						createdAt: new Date(),
						updatedAt: new Date(),
					})
					.returning()
			)[0];
		}

		// Initialize Telegram client with saved session if available
		const stringSession = new StringSession(sessionRecord.sessionString || "");
		this.client = new TelegramClient(stringSession, this.apiId, this.apiHash, {
			connectionRetries: 5,
		});

		// Check if already authenticated
		await this.client.connect();

		if (await this.client.isUserAuthorized()) {
			await this.updateAuthState("authenticated");
		} else {
			await this.updateAuthState("unauthenticated");
		}
	}

	async startAuth(): Promise<{ phoneCodeHash: string }> {
		if (!this.client) {
			throw new Error("Client not initialized");
		}

		const result = await this.client.sendCode(
			{
				apiId: this.apiId,
				apiHash: this.apiHash,
			},
			this.phoneNumber,
		);

		this.phoneCodeHash = result.phoneCodeHash;
		await this.updateAuthState("awaiting_code");

		return { phoneCodeHash: result.phoneCodeHash };
	}

	async submitPhoneCode(code: string, password?: string): Promise<void> {
		if (!this.client || !this.phoneCodeHash) {
			throw new Error("Authentication not started");
		}

		try {
			await this.client.invoke(
				new Api.auth.SignIn({
					phoneNumber: this.phoneNumber,
					phoneCodeHash: this.phoneCodeHash,
					phoneCode: code,
				}),
			);
		} catch (error: any) {
			if (error.errorMessage === "SESSION_PASSWORD_NEEDED") {
				if (!password) {
					throw new Error("2FA password required");
				}
				// Get the password information
				const passwordInfo = await this.client.invoke(
					new Api.account.GetPassword(),
				);
				// Sign in with password using the proper API
				const passwordBuffer = Buffer.from(password, "utf-8");
				await this.client.invoke(
					new Api.auth.CheckPassword({
						password: new Api.InputCheckPasswordSRP({
							srpId: passwordInfo.srpId!,
							A: passwordBuffer,
							M1: passwordBuffer,
						}),
					}),
				);
			} else {
				throw error;
			}
		}

		// Save session
		const sessionString = (this.client.session as StringSession).save();
		await this.saveSession(sessionString);
		await this.updateAuthState("authenticated");
		this.phoneCodeHash = null;
	}

	async getAuthState(): Promise<AuthState> {
		const sessionRecord = await this.db.query.sessions.findFirst({
			orderBy: (sessions, { desc }) => [desc(sessions.id)],
		});
		return (sessionRecord?.authState as AuthState) || "unauthenticated";
	}

	async isAuthenticated(): Promise<boolean> {
		if (!this.client) return false;
		try {
			return await this.client.isUserAuthorized();
		} catch (error: any) {
			// If we get AUTH_KEY_UNREGISTERED, the session is invalid
			if (
				error.errorMessage === "AUTH_KEY_UNREGISTERED" ||
				error.message?.includes("AUTH_KEY_UNREGISTERED")
			) {
				console.error("Session is invalid, clearing it");
				await this.clearSession();
				return false;
			}
			throw error;
		}
	}

	async clearSession(): Promise<void> {
		// Clear the session from database
		await this.db
			.delete(sessions)
			.where(eq(sessions.phoneNumber, this.phoneNumber));
	}

	getClient(): TelegramClient {
		if (!this.client) {
			throw new Error("Client not initialized");
		}
		if (!this.client.connected) {
			throw new Error("Client not connected");
		}
		return this.client;
	}

	private async saveSession(sessionString: string): Promise<void> {
		const sessionRecord = await this.db.query.sessions.findFirst({
			orderBy: (sessions, { desc }) => [desc(sessions.id)],
		});

		if (sessionRecord) {
			await this.db
				.update(sessions)
				.set({
					sessionString,
					updatedAt: new Date(),
				})
				.where(eq(sessions.id, sessionRecord.id));
		}
	}

	private async updateAuthState(authState: AuthState): Promise<void> {
		const sessionRecord = await this.db.query.sessions.findFirst({
			orderBy: (sessions, { desc }) => [desc(sessions.id)],
		});

		if (sessionRecord) {
			await this.db
				.update(sessions)
				.set({
					authState,
					updatedAt: new Date(),
				})
				.where(eq(sessions.id, sessionRecord.id));
		}
	}
}
