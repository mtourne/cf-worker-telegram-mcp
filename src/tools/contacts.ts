// @ts-nocheck - gramjs has loose typing but strong runtime checks
import type { TelegramClient } from "telegram";
import { Api } from "telegram/tl";
import { z } from "zod";
import { formatEntity, normalizeId, formatError } from "../telegram/helpers";

export function registerContactTools(
	server: any,
	getClient: () => TelegramClient,
) {
	// ============================================
	// LIST_CONTACTS - List all contacts
	// ============================================
	server.tool("list_contacts", {}, async () => {
		try {
			const client = getClient();

			const result = await client.invoke(new Api.contacts.GetContacts({}));

			if (result.className === "contacts.Contacts") {
				const contacts = result.users.map((user: any) => formatEntity(user));

				return {
					content: [{ type: "text", text: JSON.stringify(contacts, null, 2) }],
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
						text: formatError("CONTACT", "list_contacts", error),
					},
				],
			};
		}
	});

	// ============================================
	// SEARCH_CONTACTS - Search contacts
	// ============================================
	server.tool(
		"search_contacts",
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

				const users = result.users.map((user: any) => formatEntity(user));

				return {
					content: [{ type: "text", text: JSON.stringify(users, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "search_contacts", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_CONTACT_IDS - Get contact IDs
	// ============================================
	server.tool("get_contact_ids", {}, async () => {
		try {
			const client = getClient();

			const result = await client.invoke(new Api.contacts.GetContacts({}));

			if (result.className === "contacts.Contacts") {
				const contactIds = result.users.map((user: any) => ({
					id: user.id?.toString(),
					name: [user.firstName, user.lastName].filter(Boolean).join(" "),
					username: user.username,
				}));

				return {
					content: [
						{ type: "text", text: JSON.stringify(contactIds, null, 2) },
					],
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
						text: formatError("CONTACT", "get_contact_ids", error),
					},
				],
			};
		}
	});

	// ============================================
	// ADD_CONTACT - Add a contact
	// ============================================
	server.tool(
		"add_contact",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
			firstName: z.string().describe("First name"),
			lastName: z.string().default("").describe("Last name"),
			phone: z.string().optional().describe("Phone number"),
		},
		async ({
			userId,
			firstName,
			lastName,
			phone,
		}: {
			userId: string | number;
			firstName: string;
			lastName: string;
			phone?: string;
		}) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				await client.invoke(
					new Api.contacts.AddContact({
						id: user,
						firstName,
						lastName,
						phone: phone || "",
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Contact added successfully: ${firstName} ${lastName}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "add_contact", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// DELETE_CONTACT - Delete a contact
	// ============================================
	server.tool(
		"delete_contact",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				await client.invoke(
					new Api.contacts.DeleteContacts({
						id: [user],
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Contact deleted successfully: ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "delete_contact", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// BLOCK_USER - Block a user
	// ============================================
	server.tool(
		"block_user",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				await client.invoke(
					new Api.contacts.Block({
						id: user,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `User blocked successfully: ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "block_user", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// UNBLOCK_USER - Unblock a user
	// ============================================
	server.tool(
		"unblock_user",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				await client.invoke(
					new Api.contacts.Unblock({
						id: user,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `User unblocked successfully: ${userId}`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "unblock_user", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_DIRECT_CHAT_BY_CONTACT - Get DM with contact
	// ============================================
	server.tool(
		"get_direct_chat_by_contact",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				const formatted = formatEntity(user);

				// Get dialog info
				const dialogs = await client.getDialogs({ limit: 100 });
				const dialog = dialogs.find((d) => d.id?.toString() === formatted.id);

				const result = {
					...formatted,
					...(dialog && {
						unread_count: dialog.unreadCount,
					}),
				};

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "get_direct_chat_by_contact", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_CONTACT_CHATS - Get chats with a contact
	// ============================================
	server.tool(
		"get_contact_chats",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				// Get common chats
				const result = await client.invoke(
					new Api.messages.GetCommonChats({
						userId: user,
						maxId: BigInt(0),
						limit: 100,
					}),
				);

				const chats = result.chats.map((chat: any) => formatEntity(chat));

				return {
					content: [{ type: "text", text: JSON.stringify(chats, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "get_contact_chats", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_LAST_INTERACTION - Get last interaction with contact
	// ============================================
	server.tool(
		"get_last_interaction",
		{
			userId: z
				.union([z.string(), z.number()])
				.describe("User ID or username"),
		},
		async ({ userId }: { userId: string | number }) => {
			try {
				const client = getClient();
				const id = normalizeId(userId);
				const user = await client.getEntity(id);

				// Get last message from this user
				const messages = await client.getMessages(user, { limit: 1 });

				if (messages.length === 0) {
					return {
						content: [
							{
								type: "text",
								text: "No messages found with this contact",
							},
						],
					};
				}

				const lastMessage = messages[0];
				const result = {
					user_id: userId,
					last_message_id: lastMessage.id,
					last_message_date: new Date(lastMessage.date * 1000).toISOString(),
					last_message_text: lastMessage.message || "[Media or empty message]",
				};

				return {
					content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "get_last_interaction", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// IMPORT_CONTACTS - Import multiple contacts
	// ============================================
	server.tool(
		"import_contacts",
		{
			contacts: z
				.array(
					z.object({
						phone: z.string(),
						firstName: z.string(),
						lastName: z.string().default(""),
					}),
				)
				.describe("Array of contacts to import"),
		},
		async ({
			contacts,
		}: {
			contacts: { phone: string; firstName: string; lastName: string }[];
		}) => {
			try {
				const client = getClient();

				const inputContacts = contacts.map(
					(contact) =>
						new Api.InputPhoneContact({
							clientId: BigInt(Math.floor(Math.random() * 1000000)),
							phone: contact.phone,
							firstName: contact.firstName,
							lastName: contact.lastName,
						}),
				);

				const result = await client.invoke(
					new Api.contacts.ImportContacts({
						contacts: inputContacts,
					}),
				);

				return {
					content: [
						{
							type: "text",
							text: `Successfully imported ${result.imported.length} contact(s)`,
						},
					],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "import_contacts", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// EXPORT_CONTACTS - Export contacts
	// ============================================
	server.tool("export_contacts", {}, async () => {
		try {
			const client = getClient();

			const result = await client.invoke(new Api.contacts.GetContacts({}));

			if (result.className === "contacts.Contacts") {
				const contacts = result.users.map((user: any) => ({
					id: user.id?.toString(),
					first_name: user.firstName,
					last_name: user.lastName,
					username: user.username,
					phone: user.phone,
				}));

				return {
					content: [{ type: "text", text: JSON.stringify(contacts, null, 2) }],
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
						text: formatError("CONTACT", "export_contacts", error),
					},
				],
			};
		}
	});

	// ============================================
	// GET_BLOCKED_USERS - List blocked users
	// ============================================
	server.tool(
		"get_blocked_users",
		{
			offset: z.number().default(0).describe("Offset for pagination"),
			limit: z.number().default(100).describe("Maximum results"),
		},
		async ({ offset, limit }: { offset: number; limit: number }) => {
			try {
				const client = getClient();

				const result = await client.invoke(
					new Api.contacts.GetBlocked({
						offset,
						limit,
					}),
				);

				const blocked =
					result.className === "contacts.Blocked"
						? result.users.map((user: any) => formatEntity(user))
						: [];

				return {
					content: [{ type: "text", text: JSON.stringify(blocked, null, 2) }],
				};
			} catch (error: any) {
				return {
					content: [
						{
							type: "text",
							text: formatError("CONTACT", "get_blocked_users", error),
						},
					],
				};
			}
		},
	);

	// ============================================
	// GET_ME - Get current user info
	// ============================================
	server.tool("get_me", {}, async () => {
		try {
			const client = getClient();

			const me = await client.getMe();
			const formatted = formatEntity(me);

			return {
				content: [{ type: "text", text: JSON.stringify(formatted, null, 2) }],
			};
		} catch (error: any) {
			return {
				content: [
					{
						type: "text",
						text: formatError("CONTACT", "get_me", error),
					},
				],
			};
		}
	});
}
