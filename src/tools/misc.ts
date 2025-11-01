// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import { normalizeId, isChannel, formatError } from "../telegram/helpers";

export function registerMiscTools(server: any, getClient: () => TelegramClient) {
	// ============================================
	// LIST_TOPICS - List forum topics
	// ============================================
	server.tool(
		"list_topics",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username (must be a forum)"),
			limit: z.number().default(100).describe("Maximum topics to fetch"),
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
								text: "This operation is only available for forum channels",
							},
						],
					};
				}

				const result = await client.invoke(
					new Api.channels.GetForumTopics({
						channel: entity,
						offsetDate: 0,
						offsetId: 0,
						offsetTopic: 0,
						limit,
					}),
				);

				const topics = result.topics.map((topic: any) => ({
					id: topic.id,
					title: topic.title,
					icon_color: topic.iconColor,
					icon_emoji_id: topic.iconEmojiId?.toString(),
					top_message: topic.topMessage,
					read_inbox_max_id: topic.readInboxMaxId,
					read_outbox_max_id: topic.readOutboxMaxId,
					unread_count: topic.unreadCount,
					unread_mentions_count: topic.unreadMentionsCount,
					closed: topic.closed,
					pinned: topic.pinned,
				}));

				return {
					content: [{ type: "text", text: JSON.stringify(topics, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "list_topics", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UPDATE_PROFILE - Update user profile
	// ============================================
	server.tool(
		"update_profile",
		{
			firstName: z.string().optional().describe("First name"),
			lastName: z.string().optional().describe("Last name"),
			about: z.string().optional().describe("Bio/About text"),
		},
		async ({
			firstName,
			lastName,
			about,
		}: {
			firstName?: string;
			lastName?: string;
			about?: string;
		}) => {
			try {
				const client = getClient();

				// Update name if provided
				if (firstName !== undefined || lastName !== undefined) {
					await client.invoke(
						new Api.account.UpdateProfile({
							firstName: firstName || "",
							lastName: lastName || "",
						}),
					);
				}

				// Update bio if provided
				if (about !== undefined) {
					await client.invoke(
						new Api.account.UpdateProfile({
							about,
						}),
					);
				}

				return {
					content: [
						{
							type: "text",
							text: "Profile updated successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "update_profile", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SET_PROFILE_PHOTO - Set profile photo
	// ============================================
	server.tool(
		"set_profile_photo",
		{
			photoPath: z.string().describe("Path to photo file (in /tmp)"),
		},
		async ({ photoPath }: { photoPath: string }) => {
			try {
				const client = getClient();

				const photo = await client.uploadFile({
					file: photoPath,
					workers: 1,
				});

				await client.invoke(
					new Api.photos.UploadProfilePhoto({
						file: photo,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: "Profile photo updated successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "set_profile_photo", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DELETE_PROFILE_PHOTO - Delete profile photos
	// ============================================
	server.tool(
		"delete_profile_photo",
		{
			photoId: z
				.string()
				.optional()
				.describe("Photo ID to delete (omit to delete current)"),
		},
		async ({ photoId }: { photoId?: string }) => {
			try {
				const client = getClient();

				if (photoId) {
					// Delete specific photo
					await client.invoke(
						new Api.photos.DeletePhotos({
							id: [
								new Api.InputPhoto({
									id: BigInt(photoId),
									accessHash: BigInt(0),
									fileReference: Buffer.from([]),
								}),
							],
						}),
					);
				} else {
					// Get current photos and delete the first one
					const photos = await client.invoke(
						new Api.photos.GetUserPhotos({
							userId: "me",
							offset: 0,
							maxId: BigInt(0),
							limit: 1,
						}),
					);

					if (photos.photos.length > 0) {
						await client.invoke(
							new Api.photos.DeletePhotos({
								id: [photos.photos[0]],
							}),
						);
					}
				}

				return {
					content: [
						{
							type: "text",
							text: "Profile photo deleted successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "delete_profile_photo", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_PRIVACY_SETTINGS - Get privacy settings
	// ============================================
	server.tool(
		"get_privacy_settings",
		{
			key: z
				.enum([
					"phone_number",
					"last_seen",
					"profile_photo",
					"forwards",
					"phone_call",
					"phone_p2p",
					"voice_messages",
				])
				.describe("Privacy setting key"),
		},
		async ({ key }: { key: string }) => {
			try {
				const client = getClient();

				const keyMap: Record<string, any> = {
					phone_number: new Api.InputPrivacyKeyPhoneNumber(),
					last_seen: new Api.InputPrivacyKeyStatusTimestamp(),
					profile_photo: new Api.InputPrivacyKeyProfilePhoto(),
					forwards: new Api.InputPrivacyKeyForwards(),
					phone_call: new Api.InputPrivacyKeyPhoneCall(),
					phone_p2p: new Api.InputPrivacyKeyPhoneP2P(),
					voice_messages: new Api.InputPrivacyKeyVoiceMessages(),
				};

				const result = await client.invoke(
					new Api.account.GetPrivacy({
						key: keyMap[key],
					}),
				);

				let rulesDescription = "unknown";
				for (const rule of result.rules) {
					if (rule.className === "PrivacyValueAllowAll") {
						rulesDescription = "everyone";
					} else if (rule.className === "PrivacyValueAllowContacts") {
						rulesDescription = "contacts";
					} else if (rule.className === "PrivacyValueDisallowAll") {
						rulesDescription = "nobody";
					}
				}

				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									key,
									setting: rulesDescription,
								},
								null,
								2,
							),
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "get_privacy_settings", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SET_PRIVACY_SETTINGS - Set privacy settings
	// ============================================
	server.tool(
		"set_privacy_settings",
		{
			key: z
				.enum([
					"phone_number",
					"last_seen",
					"profile_photo",
					"forwards",
					"phone_call",
					"phone_p2p",
					"voice_messages",
				])
				.describe("Privacy setting key"),
			value: z
				.enum(["everyone", "contacts", "nobody"])
				.describe("Privacy value"),
		},
		async ({ key, value }: { key: string; value: string }) => {
			try {
				const client = getClient();

				const keyMap: Record<string, any> = {
					phone_number: new Api.InputPrivacyKeyPhoneNumber(),
					last_seen: new Api.InputPrivacyKeyStatusTimestamp(),
					profile_photo: new Api.InputPrivacyKeyProfilePhoto(),
					forwards: new Api.InputPrivacyKeyForwards(),
					phone_call: new Api.InputPrivacyKeyPhoneCall(),
					phone_p2p: new Api.InputPrivacyKeyPhoneP2P(),
					voice_messages: new Api.InputPrivacyKeyVoiceMessages(),
				};

				const valueMap: Record<string, any> = {
					everyone: [new Api.InputPrivacyValueAllowAll()],
					contacts: [new Api.InputPrivacyValueAllowContacts()],
					nobody: [new Api.InputPrivacyValueDisallowAll()],
				};

				await client.invoke(
					new Api.account.SetPrivacy({
						key: keyMap[key],
						rules: valueMap[value],
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Privacy setting updated: ${key} = ${value}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "set_privacy_settings", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// MUTE_CHAT - Mute notifications for chat
	// ============================================
	server.tool(
		"mute_chat",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			duration: z
				.number()
				.optional()
				.describe("Mute duration in seconds (omit for forever)"),
		},
		async ({
			chatId,
			duration,
		}: {
			chatId: string | number;
			duration?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const muteUntil = duration
					? Math.floor(Date.now() / 1000) + duration
					: 2147483647; // Max int32 for "forever"

				await client.invoke(
					new Api.account.UpdateNotifySettings({
						peer: new Api.InputNotifyPeer({ peer: entity }),
						settings: new Api.InputPeerNotifySettings({
							muteUntil,
						}),
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: duration
								? `Chat muted for ${duration} seconds`
								: "Chat muted forever",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "mute_chat", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UNMUTE_CHAT - Unmute notifications for chat
	// ============================================
	server.tool(
		"unmute_chat",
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
					new Api.account.UpdateNotifySettings({
						peer: new Api.InputNotifyPeer({ peer: entity }),
						settings: new Api.InputPeerNotifySettings({
							muteUntil: 0,
						}),
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: "Chat unmuted successfully",
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MISC", "unmute_chat", error),
						},
					],
				};
			}
		},
	);
}
