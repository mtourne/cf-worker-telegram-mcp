// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import {
	formatEntity,
	formatMessage,
	normalizeId,
	formatError,
} from "../telegram/helpers";

export function registerSearchTools(
	server: any,
	getClient: () => TelegramClient,
) {
	// ============================================
	// SEARCH_PUBLIC_CHATS - Search for public chats
	// ============================================
	server.tool(
		"search_public_chats",
		{
			query: z.string().describe("Search query"),
			limit: z.number().default(20).describe("Maximum results"),
		},
		async ({ query, limit }: { query: string; limit: number }) => {
			try {
				const client = getClient();

				const result = await client.invoke(
					new Api.contacts.Search({
						q: query,
						limit,
					}),
				);

				const chats = [
					...result.chats.map((chat: any) => formatEntity(chat)),
					...result.users.map((user: any) => formatEntity(user)),
				];

				return {
					content: [{ type: "text", text: JSON.stringify(chats, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "search_public_chats", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// RESOLVE_USERNAME - Resolve username to entity
	// ============================================
	server.tool(
		"resolve_username",
		{
			username: z.string().describe("Username to resolve (without @)"),
		},
		async ({ username }: { username: string }) => {
			try {
				const client = getClient();

				const cleanUsername = username.replace(/^@/, "");
				const result = await client.invoke(
					new Api.contacts.ResolveUsername({
						username: cleanUsername,
					}),
				);

				let entity;
				if (result.users.length > 0) {
					entity = formatEntity(result.users[0]);
				} else if (result.chats.length > 0) {
					entity = formatEntity(result.chats[0]);
				}

				if (!entity) {
					return {
						content: [
							{
								type: "text",
								text: `Username @${cleanUsername} not found`,
							},
						],
					};
				}

				return {
					content: [{ type: "text", text: JSON.stringify(entity, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "resolve_username", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_BOT_INFO - Get bot information
	// ============================================
	server.tool(
		"get_bot_info",
		{
			botId: z
				.union([z.string(), z.number()])
				.describe("Bot ID or username"),
		},
		async ({ botId }: { botId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(botId);
				const entity = await client.getEntity(id);

				const formatted = formatEntity(entity);

				// Get bot info
				const fullUser = await client.invoke(
					new Api.users.GetFullUser({
						id: entity,
					}),
				);

				const botInfo = fullUser.fullUser.botInfo;

				const result = {
					...formatted,
					...(botInfo && {
						bot_info: {
							description: botInfo.description,
							commands: botInfo.commands?.map((cmd: any) => ({
								command: cmd.command,
								description: cmd.description,
							})),
							menu_button: botInfo.menuButton?.className,
						},
					}),
					about: fullUser.fullUser.about,
				};

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "get_bot_info", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_STICKER_SETS - Get sticker sets
	// ============================================
	server.tool(
		"get_sticker_sets",
		{
			offset: z.number().default(0).describe("Offset for pagination"),
			limit: z.number().default(20).describe("Maximum results"),
			query: z.string().optional().describe("Search query"),
		},
		async ({
			offset,
			limit,
			query,
		}: {
			offset: number;
			limit: number;
			query?: string;
		}) => {
			try {
				const client = getClient();

				if (query) {
					// Search for sticker sets
					const result = await client.invoke(
						new Api.messages.SearchStickerSets({
							q: query,
							excludeFeatured: false,
						}),
					);

					const sets = result.sets.map((set: any) => ({
						id: set.id?.toString(),
						title: set.title,
						short_name: set.shortName,
						count: set.count,
						installed: set.installed,
					}));

					return {
						content: [{ type: "text", text: JSON.stringify(sets, null, 2) }],
					};
				}

				// Get all installed sticker sets
				const result = await client.invoke(
					new Api.messages.GetAllStickers({
						hash: BigInt(0),
					}),
				);

				if (result.className === "messages.AllStickers") {
					const sets = result.sets
						.slice(offset, offset + limit)
						.map((set: any) => ({
							id: set.id?.toString(),
							title: set.title,
							short_name: set.shortName,
							count: set.count,
							installed: set.installed,
						}));

					return {
						content: [{ type: "text", text: JSON.stringify(sets, null, 2) }],
					};
				}

				return {
					content: [{ type: "text", text: "[]" }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "get_sticker_sets", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_HISTORY - Get message history (enhanced get_messages)
	// ============================================
	server.tool(
		"get_history",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			limit: z.number().default(100).describe("Maximum messages"),
			offsetId: z.number().optional().describe("Message ID to offset from"),
			offsetDate: z
				.number()
				.optional()
				.describe("Date timestamp to offset from"),
			maxId: z.number().optional().describe("Maximum message ID"),
			minId: z.number().optional().describe("Minimum message ID"),
			addOffset: z.number().optional().describe("Additional offset"),
		},
		async ({
			chatId,
			limit,
			offsetId,
			offsetDate,
			maxId,
			minId,
			addOffset,
		}: {
			chatId: string | number;
			limit: number;
			offsetId?: number;
			offsetDate?: number;
			maxId?: number;
			minId?: number;
			addOffset?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const result = await client.invoke(
					new Api.messages.GetHistory({
						peer: entity,
						limit,
						offsetId: offsetId || 0,
						offsetDate: offsetDate || 0,
						maxId: maxId || 0,
						minId: minId || 0,
						addOffset: addOffset || 0,
						hash: BigInt(0),
					}),
				);

				const messages =
					result.className === "messages.Messages" ||
					result.className === "messages.MessagesSlice"
						? result.messages.map(formatMessage)
						: [];

				return {
					content: [{ type: "text", text: JSON.stringify(messages, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "get_history", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SET_BOT_COMMANDS - Set bot commands
	// ============================================
	server.tool(
		"set_bot_commands",
		{
			commands: z
				.array(
					z.object({
						command: z.string().describe("Command name (without /)"),
						description: z.string().describe("Command description"),
					}),
				)
				.describe("Array of bot commands"),
			scope: z
				.enum(["default", "all_private_chats", "all_group_chats", "all_chats"])
				.default("default")
				.describe("Command scope"),
			languageCode: z.string().default("").describe("Language code"),
		},
		async ({
			commands,
			scope,
			languageCode,
		}: {
			commands: { command: string; description: string }[];
			scope: string;
			languageCode: string;
		}) => {
			try {
				const client = getClient();

				const botCommands = commands.map(
					(cmd) =>
						new Api.BotCommand({
							command: cmd.command,
							description: cmd.description,
						}),
				);

				const scopeMap: Record<string, any> = {
					default: new Api.BotCommandScopeDefault(),
					all_private_chats: new Api.BotCommandScopeUsers(),
					all_group_chats: new Api.BotCommandScopeChats(),
					all_chats: new Api.BotCommandScopePeer({ peer: "me" }),
				};

				await client.invoke(
					new Api.bots.SetBotCommands({
						scope: scopeMap[scope] || new Api.BotCommandScopeDefault(),
						langCode: languageCode,
						commands: botCommands,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully set ${commands.length} bot command(s)`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("SEARCH", "set_bot_commands", error),
						},
					],
				};
			}
		},
	);
}
