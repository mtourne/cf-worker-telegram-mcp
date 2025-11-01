// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import {
	formatEntity,
	formatMessage,
	normalizeId,
	formatError,
	isChannel,
} from "../telegram/helpers";

export function registerChatTools(server: any, getClient: () => TelegramClient) {
	// ============================================
	// GET_CHATS - Paginated chat list
	// ============================================
	server.tool(
		"get_chats",
		{
			page: z.number().default(1).describe("Page number (1-indexed)"),
			pageSize: z.number().default(20).describe("Items per page"),
		},
		async ({ page, pageSize }: { page: number; pageSize: number }) => {
			try {
				const client = getClient();
				const dialogs = await client.getDialogs({ limit: page * pageSize });

				const start = (page - 1) * pageSize;
				const end = start + pageSize;
				const paginatedDialogs = dialogs.slice(start, end);

				const result = paginatedDialogs.map((dialog) => ({
					id: dialog.id?.toString(),
					title: dialog.title || dialog.name,
					unread_count: dialog.unreadCount,
					is_user: dialog.isUser,
					is_group: dialog.isGroup,
					is_channel: dialog.isChannel,
				}));

				return {
					content: [
						{ type: "text", text: JSON.stringify(result, null, 2) },
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "get_chats", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// LIST_CHATS - Filtered chat list
	// ============================================
	server.tool(
		"list_chats",
		{
			chatType: z
				.enum(["user", "group", "channel", "supergroup"])
				.optional()
				.describe("Filter by chat type"),
			limit: z.number().default(20).describe("Maximum chats to return"),
		},
		async ({
			chatType,
			limit,
		}: {
			chatType?: "user" | "group" | "channel" | "supergroup";
			limit: number;
		}) => {
			try {
				const client = getClient();
				const dialogs = await client.getDialogs({ limit: 100 });

				let filtered = dialogs;
				if (chatType) {
					filtered = dialogs.filter((d) => {
						if (chatType === "user") return d.isUser;
						if (chatType === "group") return d.isGroup && !d.entity?.megagroup;
						if (chatType === "channel") return d.isChannel && !d.entity?.megagroup;
						if (chatType === "supergroup")
							return d.isChannel && d.entity?.megagroup;
						return true;
					});
				}

				const result = filtered.slice(0, limit).map((dialog) => ({
					id: dialog.id?.toString(),
					title: dialog.title || dialog.name,
					type: dialog.isUser
						? "user"
						: dialog.isGroup
							? "group"
							: dialog.entity?.megagroup
								? "supergroup"
								: "channel",
					unread_count: dialog.unreadCount,
					...(dialog.entity?.username && {
						username: dialog.entity.username,
					}),
				}));

				return {
					content: [
						{ type: "text", text: JSON.stringify(result, null, 2) },
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "list_chats", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_CHAT - Detailed chat information
	// ============================================
	server.tool(
		"get_chat",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID, username, or phone"),
		},
		async ({ chatId }: { chatId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const formatted = formatEntity(entity);

				// Get participant count for groups/channels
				let participantCount: number | undefined;
				if (isChannel(entity)) {
					try {
						const fullChannel = await client.invoke(
							new Api.channels.GetFullChannel({ channel: entity }),
						);
						participantCount = fullChannel.fullChat.participantsCount;
					} catch {
						// Ignore if can't get participant count
					}
				}

				// Get last message
				let lastMessage;
				try {
					const messages = await client.getMessages(entity, { limit: 1 });
					if (messages.length > 0) {
						lastMessage = formatMessage(messages[0]);
					}
				} catch {
					// Ignore if can't get messages
				}

				const result = {
					...formatted,
					...(participantCount && { participant_count: participantCount }),
					...(lastMessage && { last_message: lastMessage }),
				};

				return {
					content: [
						{ type: "text", text: JSON.stringify(result, null, 2) },
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "get_chat", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// CREATE_GROUP - Create a new group
	// ============================================
	server.tool(
		"create_group",
		{
			title: z.string().describe("Group title"),
			userIds: z
				.array(z.union([z.string(), z.number()]))
				.describe("User IDs to add"),
		},
		async ({
			title,
			userIds,
		}: {
			title: string;
			userIds: (string | number)[];
		}) => {
			try {
				const client = getClient();
				const users = [];

				for (const userId of userIds) {
					const user = await client.getEntity(normalizeId(userId));
					users.push(user);
				}

				const result = await client.invoke(
					new Api.messages.CreateChat({
						title,
						users,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Group created successfully. Chat ID: ${result.chats[0]?.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("GROUP", "create_group", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// CREATE_CHANNEL - Create a channel or supergroup
	// ============================================
	server.tool(
		"create_channel",
		{
			title: z.string().describe("Channel title"),
			about: z.string().default("").describe("Channel description"),
			megagroup: z
				.boolean()
				.default(false)
				.describe("Create as supergroup instead of channel"),
		},
		async ({
			title,
			about,
			megagroup,
		}: {
			title: string;
			about: string;
			megagroup: boolean;
		}) => {
			try {
				const client = getClient();

				const result = await client.invoke(
					new Api.channels.CreateChannel({
						title,
						about,
						megagroup,
						broadcast: !megagroup,
					}),
				);

				const channelId = result.chats[0]?.id;

				return {
					content: [
						{
							type: "text",
							text: `${megagroup ? "Supergroup" : "Channel"} created successfully. ID: ${channelId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("GROUP", "create_channel", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// LEAVE_CHAT - Leave a group or channel
	// ============================================
	server.tool(
		"leave_chat",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
		},
		async ({ chatId }: { chatId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				if (isChannel(entity)) {
					await client.invoke(
						new Api.channels.LeaveChannel({ channel: entity }),
					);
				} else {
					// For regular groups, delete self as user
					await client.invoke(
						new Api.messages.DeleteChatUser({
							chatId: entity.id,
							userId: "me",
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: `Successfully left chat: ${chatId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "leave_chat", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// ARCHIVE_CHAT - Archive a chat
	// ============================================
	server.tool(
		"archive_chat",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
		},
		async ({ chatId }: { chatId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.invoke(
					new Api.folders.EditPeerFolders({
						folderPeers: [
							new Api.InputFolderPeer({
								peer: entity,
								folderId: 1, // Archive folder
							}),
						],
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully archived chat: ${chatId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "archive_chat", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UNARCHIVE_CHAT - Unarchive a chat
	// ============================================
	server.tool(
		"unarchive_chat",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
		},
		async ({ chatId }: { chatId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				await client.invoke(
					new Api.folders.EditPeerFolders({
						folderPeers: [
							new Api.InputFolderPeer({
								peer: entity,
								folderId: 0, // Main folder
							}),
						],
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully unarchived chat: ${chatId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CHAT", "unarchive_chat", error),
						},
					],
				};
			}
		},
	);
}
