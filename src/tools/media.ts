// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import { normalizeId, formatError } from "../telegram/helpers";

export function registerMediaTools(
	server: any,
	getClient: () => TelegramClient,
	storeMedia?: (buffer: Buffer, mimeType: string) => string,
) {
	// ============================================
	// SEND_FILE - Send a file to chat
	// ============================================
	server.tool(
		"send_file",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			filePath: z.string().describe("Path to file (in /tmp)"),
			caption: z.string().optional().describe("File caption"),
			replyTo: z.number().optional().describe("Message ID to reply to"),
			forceDocument: z
				.boolean()
				.optional()
				.describe("Send as document instead of media"),
		},
		async ({
			chatId,
			filePath,
			caption,
			replyTo,
			forceDocument,
		}: {
			chatId: string | number;
			filePath: string;
			caption?: string;
			replyTo?: number;
			forceDocument?: boolean;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const result = await client.sendFile(entity, {
					file: filePath,
					caption: caption,
					replyTo: replyTo,
					forceDocument: forceDocument,
				});

				return {
					content: [
						{
							type: "text",
							text: `File sent successfully. Message ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "send_file", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DOWNLOAD_MEDIA - Download media and return as base64
	// ============================================
	server.tool(
		"download_media",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Message ID containing media"),
		},
		async ({
			chatId,
			messageId,
		}: {
			chatId: string | number;
			messageId: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				// Get the message
				const messages = await client.getMessages(entity, {
					ids: [messageId],
				});

				if (messages.length === 0) {
					return {
						content: [
							{
								type: "text",
								text: `Message ${messageId} not found`,
							},
						],
					};
				}

				const message = messages[0];

				if (!message.media) {
					return {
						content: [
							{
								type: "text",
								text: `Message ${messageId} has no media`,
							},
						],
					};
				}

				// Download directly as Buffer (no filesystem needed)
				const fileBuffer = await client.downloadMedia(message, {
					outputFile: undefined, // Force download as Buffer
				});

				if (!fileBuffer) {
					return {
						content: [
							{
								type: "text",
								text: "Failed to download media",
							},
						],
					};
				}

				// Determine media type
				let mediaType = "unknown";
				let mimeType = "application/octet-stream";

				if (message.media.className === "MessageMediaPhoto") {
					mediaType = "photo";
					mimeType = "image/jpeg";
				} else if (message.media.className === "MessageMediaDocument") {
					const doc = message.media.document;
					mediaType = "document";
					if (doc.mimeType) {
						mimeType = doc.mimeType;
					}

					// Determine specific type
					for (const attr of doc.attributes || []) {
						if (attr.className === "DocumentAttributeVideo") {
							mediaType = "video";
						} else if (attr.className === "DocumentAttributeAudio") {
							mediaType = attr.voice ? "voice" : "audio";
						} else if (attr.className === "DocumentAttributeSticker") {
							mediaType = "sticker";
						} else if (attr.className === "DocumentAttributeAnimated") {
							mediaType = "gif";
						}
					}
				}

				const buffer = Buffer.from(fileBuffer);

				// If storeMedia is available, use it to serve media via URL
				if (storeMedia) {
					const mediaPath = storeMedia(buffer, mimeType);
					const result = {
						message_id: messageId,
						media_type: mediaType,
						mime_type: mimeType,
						size: buffer.length,
						url: mediaPath,
						note: "Media is cached for 1 hour. Access it at the provided URL.",
					};

					return {
						content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
					};
				}

				// Fallback to base64 if storeMedia not available
				const base64 = buffer.toString("base64");
				const result = {
					message_id: messageId,
					media_type: mediaType,
					mime_type: mimeType,
					size: buffer.length,
					base64_data: base64,
				};

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "download_media", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SEND_VOICE - Send voice message
	// ============================================
	server.tool(
		"send_voice",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			filePath: z.string().describe("Path to voice file (in /tmp)"),
			duration: z.number().optional().describe("Voice duration in seconds"),
			waveform: z
				.array(z.number())
				.optional()
				.describe("Voice waveform for visualization"),
			replyTo: z.number().optional().describe("Message ID to reply to"),
		},
		async ({
			chatId,
			filePath,
			duration,
			waveform,
			replyTo,
		}: {
			chatId: string | number;
			filePath: string;
			duration?: number;
			waveform?: number[];
			replyTo?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const attributes = [
					new Api.DocumentAttributeAudio({
						voice: true,
						duration: duration || 0,
						waveform: waveform ? Buffer.from(waveform) : undefined,
					}),
				];

				const result = await client.sendFile(entity, {
					file: filePath,
					attributes: attributes,
					replyTo: replyTo,
				});

				return {
					content: [
						{
							type: "text",
							text: `Voice message sent successfully. Message ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "send_voice", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SEND_STICKER - Send sticker
	// ============================================
	server.tool(
		"send_sticker",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			sticker: z
				.string()
				.describe("Sticker file path or existing sticker file ID"),
			replyTo: z.number().optional().describe("Message ID to reply to"),
		},
		async ({
			chatId,
			sticker,
			replyTo,
		}: {
			chatId: string | number;
			sticker: string;
			replyTo?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const result = await client.sendFile(entity, {
					file: sticker,
					replyTo: replyTo,
				});

				return {
					content: [
						{
							type: "text",
							text: `Sticker sent successfully. Message ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "send_sticker", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_MEDIA_INFO - Get media information
	// ============================================
	server.tool(
		"get_media_info",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			messageId: z.number().describe("Message ID containing media"),
		},
		async ({
			chatId,
			messageId,
		}: {
			chatId: string | number;
			messageId: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const messages = await client.getMessages(entity, {
					ids: [messageId],
				});

				if (messages.length === 0) {
					return {
						content: [
							{
								type: "text",
								text: `Message ${messageId} not found`,
							},
						],
					};
				}

				const message = messages[0];

				if (!message.media) {
					return {
						content: [
							{
								type: "text",
								text: `Message ${messageId} has no media`,
							},
						],
					};
				}

				const mediaInfo: any = {
					message_id: messageId,
					media_type: message.media.className,
				};

				if (message.media.className === "MessageMediaPhoto") {
					const photo = message.media.photo;
					mediaInfo.photo_id = photo.id?.toString();
					mediaInfo.sizes = photo.sizes?.map((size: any) => ({
						type: size.type,
						width: size.w,
						height: size.h,
						size: size.size,
					}));
				} else if (message.media.className === "MessageMediaDocument") {
					const doc = message.media.document;
					mediaInfo.document_id = doc.id?.toString();
					mediaInfo.mime_type = doc.mimeType;
					mediaInfo.size = doc.size?.toString();

					// Extract attributes
					const attributes: any = {};
					for (const attr of doc.attributes || []) {
						if (attr.className === "DocumentAttributeFilename") {
							attributes.filename = attr.fileName;
						} else if (attr.className === "DocumentAttributeVideo") {
							attributes.video = {
								duration: attr.duration,
								width: attr.w,
								height: attr.h,
							};
						} else if (attr.className === "DocumentAttributeAudio") {
							attributes.audio = {
								duration: attr.duration,
								title: attr.title,
								performer: attr.performer,
								voice: attr.voice,
							};
						} else if (attr.className === "DocumentAttributeSticker") {
							attributes.sticker = {
								alt: attr.alt,
							};
						}
					}
					mediaInfo.attributes = attributes;
				}

				return {
					content: [{ type: "text", text: JSON.stringify(mediaInfo, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "get_media_info", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// SEND_GIF - Send GIF/animation
	// ============================================
	server.tool(
		"send_gif",
		{
			chatId: z
				.union([z.string(), z.number()])
				.describe("Chat ID or username"),
			filePath: z.string().describe("Path to GIF file (in /tmp)"),
			caption: z.string().optional().describe("GIF caption"),
			replyTo: z.number().optional().describe("Message ID to reply to"),
		},
		async ({
			chatId,
			filePath,
			caption,
			replyTo,
		}: {
			chatId: string | number;
			filePath: string;
			caption?: string;
			replyTo?: number;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(chatId);
				const entity = await client.getEntity(id);

				const attributes = [new Api.DocumentAttributeAnimated()];

				const result = await client.sendFile(entity, {
					file: filePath,
					attributes: attributes,
					caption: caption,
					replyTo: replyTo,
				});

				return {
					content: [
						{
							type: "text",
							text: `GIF sent successfully. Message ID: ${result.id}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("MEDIA", "send_gif", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_GIF_SEARCH - Search for GIFs
	// ============================================
	server.tool(
		"get_gif_search",
		{
			query: z.string().describe("Search query for GIFs"),
			offset: z.string().default("").describe("Offset for pagination"),
		},
		async ({ query, offset }: { query: string; offset: string }) => {
			try {
				const client = getClient();

				const result = await client.invoke(
					new Api.messages.GetInlineBotResults({
						bot: "@gif",
						peer: "me",
						query: query,
						offset: offset,
					}),
				);

				const gifs = result.results.map((gif: any) => ({
					id: gif.id,
					type: gif.type,
					title: gif.title || gif.description,
					url: gif.sendMessage?.media?.url,
				}));

				return {
					content: [
						{
							type: "text",
							text: JSON.stringify(
								{
									gifs,
									next_offset: result.nextOffset,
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
							text: formatError("MEDIA", "get_gif_search", error),
						},
					],
				};
			}
		},
	);
}
