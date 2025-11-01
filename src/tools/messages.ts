// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import {
	formatMessage,
	normalizeId,
	parseDate,
	formatError,
} from "../telegram/helpers";

export function registerMessageTools(
	server: any,
	getClient: () => TelegramClient,
) {
	// ============================================
	// GET_MESSAGES - Get messages with pagination
	// ============================================
	server.tool(
		"get_messages",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			limit: z.number().default(10).describe("Number of messages to fetch"),
			offsetId: z.number().optional().describe("Message ID to offset from"),
			minId: z.number().optional().describe("Minimum message ID"),
			maxId: z.number().optional().describe("Maximum message ID"),
		},
		async ({
			chatId,
			limit,
			offsetId,
			minId,
			maxId,
		}: {
			chatId: string | number;
			limit: number;
			offsetId?: number;
			minId?: number;
			maxId?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const messages = await client.getMessages(entity, {
					limit,
					offsetId,
					minId,
					maxId,
				});

				const result = messages.map(formatMessage);

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "get_messages", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// LIST_MESSAGES - List messages with date filtering
	// ============================================
	server.tool(
		"list_messages",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			limit: z.number().default(20).describe("Number of messages to fetch"),
			startDate: z.string().optional().describe("Start date (ISO 8601)"),
			endDate: z.string().optional().describe("End date (ISO 8601)"),
			search: z.string().optional().describe("Search query"),
		},
		async ({
			chatId,
			limit,
			startDate,
			endDate,
			search,
		}: {
			chatId: string | number;
			limit: number;
			startDate?: string;
			endDate?: string;
			search?: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const options: any = { limit };

				if (startDate) {
					options.offsetDate = parseDate(startDate);
				}

				if (search) {
					options.search = search;
				}

				const messages = await client.getMessages(entity, options);

				let filtered = messages;

				// Filter by end date if provided
				if (endDate) {
					const endTimestamp = parseDate(endDate);
					filtered = filtered.filter((msg) => msg.date <= endTimestamp);
				}

				const result = filtered.map(formatMessage);

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "list_messages", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SEND_MESSAGE - Send a message
	// ============================================
	server.tool(
		"send_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			text: z.string().describe("Message text"),
			replyTo: z.number().optional().describe("Message ID to reply to"),
			silent: z.boolean().optional().describe("Send silently"),
		},
		async ({
			chatId,
			text,
			replyTo,
			silent,
		}: {
			chatId: string | number;
			text: string;
			replyTo?: number;
			silent?: boolean;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const result = await client.sendMessage(entity, {
					message: text,
					replyTo: replyTo,
					silent: silent,
				});

				return {
					content: [
						{
							type: "text",
							text: `Message sent successfully. ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "send_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// REPLY_TO_MESSAGE - Reply to a specific message
	// ============================================
	server.tool(
		"reply_to_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Message ID to reply to"),
			text: z.string().describe("Reply text"),
			silent: z.boolean().optional().describe("Send silently"),
		},
		async ({
			chatId,
			messageId,
			text,
			silent,
		}: {
			chatId: string | number;
			messageId: number;
			text: string;
			silent?: boolean;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const result = await client.sendMessage(entity, {
					message: text,
					replyTo: messageId,
					silent: silent,
				});

				return {
					content: [
						{
							type: "text",
							text: `Reply sent successfully. ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "reply_to_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// EDIT_MESSAGE - Edit a message
	// ============================================
	server.tool(
		"edit_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Message ID to edit"),
			text: z.string().describe("New message text"),
		},
		async ({
			chatId,
			messageId,
			text,
		}: {
			chatId: string | number;
			messageId: number;
			text: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.editMessage(entity, {
					message: messageId,
					text: text,
				});

				return {
					content: [
						{
							type: "text",
							text: `Message ${messageId} edited successfully`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "edit_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DELETE_MESSAGE - Delete messages
	// ============================================
	server.tool(
		"delete_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageIds: z
				.array(z.number())
				.describe("Message IDs to delete (max 100)"),
			revoke: z
				.boolean()
				.default(true)
				.describe("Delete for both sides (requires permissions)"),
		},
		async ({
			chatId,
			messageIds,
			revoke,
		}: {
			chatId: string | number;
			messageIds: number[];
			revoke: boolean;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.deleteMessages(entity, messageIds, { revoke });

				return {
					content: [
						{
							type: "text",
							text: `Successfully deleted ${messageIds.length} message(s)`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "delete_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// FORWARD_MESSAGE - Forward messages
	// ============================================
	server.tool(
		"forward_message",
		{
			fromChatId: z
				.union([z.string(), z.number()])
				.describe("Source chat ID or username"),
			toChatId: z
				.union([z.string(), z.number()])
				.describe("Destination chat ID or username"),
			messageIds: z.array(z.number()).describe("Message IDs to forward"),
			silent: z.boolean().optional().describe("Forward silently"),
		},
		async ({
			fromChatId,
			toChatId,
			messageIds,
			silent,
		}: {
			fromChatId: string | number;
			toChatId: string | number;
			messageIds: number[];
			silent?: boolean;
		}) => {
			try {
				const client = getClient();
				const fromId = normalizeId(fromChatId);
				const toId = normalizeId(toChatId);
				const fromEntity = await client.getEntity(fromId);
				const toEntity = await client.getEntity(toId);

				const result = await client.forwardMessages(toEntity, {
					messages: messageIds,
					fromPeer: fromEntity,
					silent: silent,
				});

				return {
					content: [
						{
							type: "text",
							text: `Successfully forwarded ${messageIds.length} message(s)`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "forward_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SEARCH_MESSAGES - Search messages in a chat
	// ============================================
	server.tool(
		"search_messages",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			query: z.string().describe("Search query"),
			limit: z.number().default(20).describe("Maximum results"),
			filter: z
				.enum([
					"all",
					"photo",
					"video",
					"document",
					"url",
					"audio",
					"voice",
					"gif",
				])
				.optional()
				.describe("Media filter type"),
		},
		async ({
			chatId,
			query,
			limit,
			filter,
		}: {
			chatId: string | number;
			query: string;
			limit: number;
			filter?: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const options: any = {
					search: query,
					limit,
				};

				// Map filter to gramjs filter
				if (filter && filter !== "all") {
					const filterMap: Record<string, any> = {
						photo: Api.InputMessagesFilterPhotos,
						video: Api.InputMessagesFilterVideo,
						document: Api.InputMessagesFilterDocument,
						url: Api.InputMessagesFilterUrl,
						audio: Api.InputMessagesFilterMusic,
						voice: Api.InputMessagesFilterVoice,
						gif: Api.InputMessagesFilterGif,
					};

					if (filterMap[filter]) {
						options.filter = new filterMap[filter]();
					}
				}

				const messages = await client.getMessages(entity, options);
				const result = messages.map(formatMessage);

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "search_messages", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_MESSAGE_CONTEXT - Get surrounding messages
	// ============================================
	server.tool(
		"get_message_context",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Center message ID"),
			before: z.number().default(5).describe("Messages before"),
			after: z.number().default(5).describe("Messages after"),
		},
		async ({
			chatId,
			messageId,
			before,
			after,
		}: {
			chatId: string | number;
			messageId: number;
			before: number;
			after: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				// Get messages before
				const messagesBefore = await client.getMessages(entity, {
					limit: before,
					offsetId: messageId,
				});

				// Get the target message
				const targetMessage = await client.getMessages(entity, {
					ids: [messageId],
				});

				// Get messages after
				const messagesAfter = await client.getMessages(entity, {
					limit: after,
					minId: messageId,
				});

				const allMessages = [
					...messagesBefore.reverse(),
					...targetMessage,
					...messagesAfter,
				];

				const result = allMessages.map(formatMessage);

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "get_message_context", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// PIN_MESSAGE - Pin a message
	// ============================================
	server.tool(
		"pin_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Message ID to pin"),
			notify: z
				.boolean()
				.default(false)
				.describe("Notify all members about the pinned message"),
		},
		async ({
			chatId,
			messageId,
			notify,
		}: {
			chatId: string | number;
			messageId: number;
			notify: boolean;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.pinMessage(entity, messageId, !notify);

				return {
					content: [
						{
							type: "text",
							text: `Message ${messageId} pinned successfully`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "pin_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UNPIN_MESSAGE - Unpin a message
	// ============================================
	server.tool(
		"unpin_message",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z
				.number()
				.optional()
				.describe("Message ID to unpin (omit to unpin all)"),
		},
		async ({
			chatId,
			messageId,
		}: {
			chatId: string | number;
			messageId?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				if (messageId) {
					await client.unpinMessage(entity, messageId);
					return {
						content: [
							{
								type: "text",
								text: `Message ${messageId} unpinned successfully`,
							},
						],
					};
				}

				// Unpin all messages
				await client.unpinMessage(entity);
				return {
					content: [
						{
							type: "text",
							text: "All messages unpinned successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "unpin_message", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// MARK_AS_READ - Mark messages as read
	// ============================================
	server.tool(
		"mark_as_read",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			maxId: z
				.number()
				.optional()
				.describe("Mark all messages up to this ID as read"),
		},
		async ({
			chatId,
			maxId,
		}: {
			chatId: string | number;
			maxId?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.markAsRead(entity, maxId);

				return {
					content: [
						{
							type: "text",
							text: maxId
								? `Marked messages up to ${maxId} as read`
								: "Marked all messages as read",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MESSAGE", "mark_as_read", error),
						},
					],
				};
			}
		},
	);
}
