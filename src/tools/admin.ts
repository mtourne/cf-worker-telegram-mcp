// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import {
	formatEntity,
	normalizeId,
	isChannel,
	formatError,
} from "../telegram/helpers";

export function registerAdminTools(
	server: any,
	getClient: () => TelegramClient,
) {
	// ============================================
	// GET_PARTICIPANTS - Get channel/group participants
	// ============================================
	server.tool(
		"get_participants",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			limit: z.number().default(100).describe("Maximum participants"),
			filter: z
				.enum(["all", "recent", "admins", "kicked", "bots", "banned"])
				.default("all")
				.describe("Participant filter"),
		},
		async ({
			chatId,
			limit,
			filter,
		}: {
			chatId: string | number;
			limit: number;
			filter: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				// Map filter to API filter
				const filterMap: Record<string, any> = {
					all: new Api.ChannelParticipantsRecent(),
					recent: new Api.ChannelParticipantsRecent(),
					admins: new Api.ChannelParticipantsAdmins(),
					kicked: new Api.ChannelParticipantsKicked({ q: "" }),
					bots: new Api.ChannelParticipantsBots(),
					banned: new Api.ChannelParticipantsBanned({ q: "" }),
				};

				const result = await client.invoke(
					new Api.channels.GetParticipants({
						channel: entity,
						filter: filterMap[filter] || new Api.ChannelParticipantsRecent(),
						offset: 0,
						limit,
					}),
				);

				if (
					result.className !== "channels.ChannelParticipants" &&
					result.className !== "channels.ChannelParticipantsSlice"
				) {
					return {
						content: [{ type: "text", text: "[]" }],
					};
				}

				const participants = result.users.map((user: any) => ({
					...formatEntity(user),
					participant_type:
						result.participants.find((p: any) => p.userId?.equals(user.id))
							?.className || "unknown",
				}));

				return {
					content: [
						{ type: "text", text: JSON.stringify(participants, null, 2) },
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "get_participants", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_ADMINS - Get administrators
	// ============================================
	server.tool(
		"get_admins",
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

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				const result = await client.invoke(
					new Api.channels.GetParticipants({
						channel: entity,
						filter: new Api.ChannelParticipantsAdmins(),
						offset: 0,
						limit: 100,
					}),
				);

				if (
					result.className !== "channels.ChannelParticipants" &&
					result.className !== "channels.ChannelParticipantsSlice"
				) {
					return {
						content: [{ type: "text", text: "[]" }],
					};
				}

				const admins = result.users.map((user: any) => {
					const participant = result.participants.find((p: any) =>
						p.userId?.equals(user.id),
					);
					return {
						...formatEntity(user),
						admin_rights:
							participant?.className === "ChannelParticipantAdmin"
								? participant.adminRights
								: null,
					};
				});

				return {
					content: [{ type: "text", text: JSON.stringify(admins, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "get_admins", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_BANNED_USERS - Get banned users
	// ============================================
	server.tool(
		"get_banned_users",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			limit: z.number().default(100).describe("Maximum results"),
		},
		async ({ chatId, limit }: { chatId: string | number; limit: number }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				const result = await client.invoke(
					new Api.channels.GetParticipants({
						channel: entity,
						filter: new Api.ChannelParticipantsBanned({ q: "" }),
						offset: 0,
						limit,
					}),
				);

				if (
					result.className !== "channels.ChannelParticipants" &&
					result.className !== "channels.ChannelParticipantsSlice"
				) {
					return {
						content: [{ type: "text", text: "[]" }],
					};
				}

				const banned = result.users.map((user: any) => formatEntity(user));

				return {
					content: [{ type: "text", text: JSON.stringify(banned, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "get_banned_users", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// INVITE_TO_GROUP - Invite users to group
	// ============================================
	server.tool(
		"invite_to_group",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			userIds: z
				.array(z.union([z.string(), z.number()]))
				.describe("User IDs to invite"),
		},
		async ({
			chatId,
			userIds,
		}: {
			chatId: string | number;
			userIds: (string | number)[];
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const users = [];
				for (const userId of userIds) {
					const user = await client.getEntity(normalizeId(userId));
					users.push(user);
				}

				if (isChannel(entity)) {
					await client.invoke(
						new Api.channels.InviteToChannel({
							channel: entity,
							users,
						}),
					);
				} else {
					// Regular group
					for (const user of users) {
						await client.invoke(
							new Api.messages.AddChatUser({
								chatId: entity.id,
								userId: user,
							}),
						);
					}
				}

				return {
					content: [
						{
							type: "text",
							text: `Successfully invited ${userIds.length} user(s)`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "invite_to_group", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// PROMOTE_ADMIN - Promote user to admin
	// ============================================
	server.tool(
		"promote_admin",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID to promote"),
			title: z.string().default("Admin").describe("Admin title"),
			canChangeInfo: z.boolean().default(false),
			canPostMessages: z.boolean().default(false),
			canEditMessages: z.boolean().default(false),
			canDeleteMessages: z.boolean().default(true),
			canBanUsers: z.boolean().default(true),
			canInviteUsers: z.boolean().default(true),
			canPinMessages: z.boolean().default(true),
			canManageCall: z.boolean().default(false),
		},
		async ({
			chatId,
			userId,
			title,
			canChangeInfo,
			canPostMessages,
			canEditMessages,
			canDeleteMessages,
			canBanUsers,
			canInviteUsers,
			canPinMessages,
			canManageCall,
		}: {
			chatId: string | number;
			userId: string | number;
			title: string;
			canChangeInfo: boolean;
			canPostMessages: boolean;
			canEditMessages: boolean;
			canDeleteMessages: boolean;
			canBanUsers: boolean;
			canInviteUsers: boolean;
			canPinMessages: boolean;
			canManageCall: boolean;
		}) => {
			try {
				const client = getClient();
				const chatIdNorm = normalizeId(chatId);
				const userIdNorm = normalizeId(userId);
				const entity = await client.getEntity(chatIdNorm);
				const user = await client.getEntity(userIdNorm);

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				const adminRights = new Api.ChatAdminRights({
					changeInfo: canChangeInfo,
					postMessages: canPostMessages,
					editMessages: canEditMessages,
					deleteMessages: canDeleteMessages,
					banUsers: canBanUsers,
					inviteUsers: canInviteUsers,
					pinMessages: canPinMessages,
					manageCall: canManageCall,
					anonymous: false,
					addAdmins: false,
					manageTopics: false,
					other: false,
				});

				await client.invoke(
					new Api.channels.EditAdmin({
						channel: entity,
						userId: user,
						adminRights,
						rank: title,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully promoted ${userId} to admin`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "promote_admin", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DEMOTE_ADMIN - Demote admin
	// ============================================
	server.tool(
		"demote_admin",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			userId: z.union([z.string(), z.number()]).describe("User ID to demote"),
		},
		async ({
			chatId,
			userId,
		}: {
			chatId: string | number;
			userId: string | number;
		}) => {
			try {
				const client = getClient();
				const chatIdNorm = normalizeId(chatId);
				const userIdNorm = normalizeId(userId);
				const entity = await client.getEntity(chatIdNorm);
				const user = await client.getEntity(userIdNorm);

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				// Remove all admin rights
				const noRights = new Api.ChatAdminRights({
					changeInfo: false,
					postMessages: false,
					editMessages: false,
					deleteMessages: false,
					banUsers: false,
					inviteUsers: false,
					pinMessages: false,
					manageCall: false,
					anonymous: false,
					addAdmins: false,
					manageTopics: false,
					other: false,
				});

				await client.invoke(
					new Api.channels.EditAdmin({
						channel: entity,
						userId: user,
						adminRights: noRights,
						rank: "",
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully demoted admin ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "demote_admin", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// BAN_USER - Ban user from chat
	// ============================================
	server.tool(
		"ban_user",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			userId: z.union([z.string(), z.number()]).describe("User ID to ban"),
			revokeHistory: z
				.boolean()
				.default(false)
				.describe("Delete all messages from user"),
		},
		async ({
			chatId,
			userId,
			revokeHistory,
		}: {
			chatId: string | number;
			userId: string | number;
			revokeHistory: boolean;
		}) => {
			try {
				const client = getClient();
				const chatIdNorm = normalizeId(chatId);
				const userIdNorm = normalizeId(userId);
				const entity = await client.getEntity(chatIdNorm);
				const user = await client.getEntity(userIdNorm);

				if (isChannel(entity)) {
					await client.invoke(
						new Api.channels.EditBanned({
							channel: entity,
							participant: user,
							bannedRights: new Api.ChatBannedRights({
								viewMessages: true,
								sendMessages: true,
								sendMedia: true,
								sendStickers: true,
								sendGifs: true,
								sendGames: true,
								sendInline: true,
								embedLinks: true,
								sendPolls: true,
								changeInfo: true,
								inviteUsers: true,
								pinMessages: true,
								untilDate: 0, // Forever
							}),
						}),
					);
				} else {
					// Regular group
					await client.invoke(
						new Api.messages.DeleteChatUser({
							chatId: entity.id,
							userId: user,
							revokeHistory,
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: `Successfully banned user ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "ban_user", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UNBAN_USER - Unban user
	// ============================================
	server.tool(
		"unban_user",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			userId: z.union([z.string(), z.number()]).describe("User ID to unban"),
		},
		async ({
			chatId,
			userId,
		}: {
			chatId: string | number;
			userId: string | number;
		}) => {
			try {
				const client = getClient();
				const chatIdNorm = normalizeId(chatId);
				const userIdNorm = normalizeId(userId);
				const entity = await client.getEntity(chatIdNorm);
				const user = await client.getEntity(userIdNorm);

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				// Remove ban by giving normal user rights
				await client.invoke(
					new Api.channels.EditBanned({
						channel: entity,
						participant: user,
						bannedRights: new Api.ChatBannedRights({
							viewMessages: false,
							sendMessages: false,
							sendMedia: false,
							sendStickers: false,
							sendGifs: false,
							sendGames: false,
							sendInline: false,
							embedLinks: false,
							sendPolls: false,
							changeInfo: false,
							inviteUsers: false,
							pinMessages: false,
							untilDate: 0,
						}),
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully unbanned user ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "unban_user", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// EDIT_CHAT_TITLE - Change chat title
	// ============================================
	server.tool(
		"edit_chat_title",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			title: z.string().describe("New chat title"),
		},
		async ({ chatId, title }: { chatId: string | number; title: string }) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				if (isChannel(entity)) {
					await client.invoke(
						new Api.channels.EditTitle({
							channel: entity,
							title,
						}),
					);
				} else {
					await client.invoke(
						new Api.messages.EditChatTitle({
							chatId: entity.id,
							title,
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: `Chat title updated successfully to: ${title}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "edit_chat_title", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// EDIT_CHAT_PHOTO - Change chat photo
	// ============================================
	server.tool(
		"edit_chat_photo",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			photoPath: z.string().describe("Path to photo file (in /tmp)"),
		},
		async ({
			chatId,
			photoPath,
		}: {
			chatId: string | number;
			photoPath: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				// @ts-ignore - gramjs accepts string file paths
				const photo = await client.uploadFile({
					file: photoPath,
					workers: 1,
				});

				if (isChannel(entity)) {
					await client.invoke(
						new Api.channels.EditPhoto({
							channel: entity,
							photo: new Api.InputChatUploadedPhoto({
								file: photo,
							}),
						}),
					);
				} else {
					await client.invoke(
						new Api.messages.EditChatPhoto({
							chatId: entity.id,
							photo: new Api.InputChatUploadedPhoto({
								file: photo,
							}),
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: "Chat photo updated successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "edit_chat_photo", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DELETE_CHAT_PHOTO - Delete chat photo
	// ============================================
	server.tool(
		"delete_chat_photo",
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
						new Api.channels.EditPhoto({
							channel: entity,
							photo: new Api.InputChatPhotoEmpty(),
						}),
					);
				} else {
					await client.invoke(
						new Api.messages.EditChatPhoto({
							chatId: entity.id,
							photo: new Api.InputChatPhotoEmpty(),
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: "Chat photo deleted successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "delete_chat_photo", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_INVITE_LINK - Get invite link
	// ============================================
	server.tool(
		"get_invite_link",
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

				if (!isChannel(entity)) {
					return {
						content: [
							{
								type: "text",
								text: "This operation is only available for channels and supergroups",
							},
						],
					};
				}

				const result = await client.invoke(
					new Api.messages.ExportChatInvite({
						peer: entity,
					}),
				);

				const link =
					result.className === "ChatInviteExported" ? result.link : null;

				return {
					content: [
						{
							type: "text",
							text: link || "Could not get invite link",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "get_invite_link", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// EXPORT_CHAT_INVITE - Export invite link
	// ============================================
	server.tool(
		"export_chat_invite",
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

				const result = await client.invoke(
					new Api.messages.ExportChatInvite({
						peer: entity,
					}),
				);

				const link =
					result.className === "ChatInviteExported" ? result.link : null;

				return {
					content: [
						{
							type: "text",
							text: link || "Could not export invite link",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "export_chat_invite", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// JOIN_CHAT_BY_LINK - Join chat via link
	// ============================================
	server.tool(
		"join_chat_by_link",
		{
			inviteLink: z.string().describe("Invite link or hash"),
		},
		async ({ inviteLink }: { inviteLink: string }) => {
			try {
				const client = getClient();

				// Extract hash from link if full URL provided
				const hash = inviteLink.includes("joinchat/")
					? inviteLink.split("joinchat/")[1]
					: inviteLink.replace("+", "");

				const result = await client.invoke(
					new Api.messages.ImportChatInvite({
						hash,
					}),
				);

				// @ts-ignore - gramjs Updates type
				const chatTitle = result.chats?.[0]?.title || "Unknown";

				return {
					content: [
						{
							type: "text",
							text: `Successfully joined chat: ${chatTitle}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "join_chat_by_link", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// IMPORT_CHAT_INVITE - Import chat invite (alias for join_chat_by_link)
	// ============================================
	server.tool(
		"import_chat_invite",
		{
			inviteLink: z.string().describe("Invite link or hash"),
		},
		async ({ inviteLink }: { inviteLink: string }) => {
			try {
				const client = getClient();

				const hash = inviteLink.includes("joinchat/")
					? inviteLink.split("joinchat/")[1]
					: inviteLink.replace("+", "");

				const result = await client.invoke(
					new Api.messages.ImportChatInvite({
						hash,
					}),
				);

				// @ts-ignore - gramjs Updates type
				const chatTitle = result.chats?.[0]?.title || "Unknown";

				return {
					content: [
						{
							type: "text",
							text: `Successfully imported chat invite: ${chatTitle}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("ADMIN", "import_chat_invite", error),
						},
					],
				};
			}
		},
	);
}
