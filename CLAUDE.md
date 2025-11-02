# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a **Telegram MCP (Model Context Protocol) Server** that runs on Cloudflare Workers. It provides AI agents with full access to Telegram messaging through 100+ MCP tools organized into 7 categories. The implementation uses gramjs (not Telethon) to work in the Workers environment, with Durable Objects for session persistence via Drizzle ORM.

## Development Commands

```bash
# Start local development server (http://localhost:8787)
npm run dev

# Type checking
npm run type-check

# Format code with Biome
npm run format

# Lint and auto-fix with Biome
npm run lint:fix

# Generate Cloudflare types (run after changing wrangler.jsonc)
npm run cf-typegen

# Deploy to Cloudflare
npm run deploy

# Database commands (for schema changes)
npm run db:generate  # Generate migrations
npm run db:migrate   # Apply migrations
```

## Architecture

### Core Components

1. **`src/index.ts`** - Main worker and Durable Object
   - **Main Worker**: Simple proxy that routes requests to Durable Object
   - **`TelegramMCPSession` Durable Object**: Contains everything:
     - Telegram client (gramjs)
     - MCP Server with all tools
     - MCP Handler (via `createMcpHandler`)
     - Media cache for serving downloaded files
   - Routes: `/mcp`, `/{AUTH_SECRET_PATH}/*`, `/media/{uuid}`
   - Uses a **single global Durable Object instance** (`telegram-mcp-global`)

2. **`src/telegram/client.ts`** - Telegram client wrapper
   - `TelegramClientWrapper` class manages gramjs `TelegramClient`
   - Handles authentication flow (phone code, optional 2FA)
   - Uses `StringSession` for session persistence (stored as text in DB)
   - Methods: `initialize()`, `startAuth()`, `submitPhoneCode()`, `getAuthState()`, `isAuthenticated()`

3. **`src/db/`** - Database layer
   - `schema.ts` - Drizzle schema for sessions table (session_string, auth_state, phone_number)
   - `client.ts` - Creates Drizzle client from Durable Object storage
   - Session data survives worker restarts

4. **`src/ui/auth.html`** - Authentication web interface
   - Standalone HTML page with inline CSS/JS
   - Communicates with `/{AUTH_SECRET_PATH}/status`, `/start`, `/verify` endpoints
   - Handles phone code submission and 2FA password

5. **`src/tools/`** - MCP tool implementations
   - `chats.ts` - Chat and group management tools
   - `messages.ts` - Message sending, editing, retrieving
   - `media.ts` - Media download/upload, photo/video/voice handling
   - `contacts.ts` - Contact management
   - `admin.ts` - Admin tools for groups
   - `misc.ts` - Miscellaneous utilities
   - `search.ts` - Search functionality

### Key Technical Constraints

- **gramjs compatibility**: Uses `telegram` package (gramjs), not Telethon. This is critical for Cloudflare Workers compatibility.
- **Node.js compat mode**: `wrangler.jsonc` has `"compatibility_flags": ["nodejs_compat"]` for Buffer support.
- **Single Durable Object**: All state (Telegram client, MCP server, media cache) lives in one DO instance.
- **No filesystem**: Media downloads happen in-memory as Buffers. No `/tmp` filesystem usage.
- **Media caching**: Downloaded media is cached in memory and served via `/media/{uuid}` URLs for 1 hour.
- **Serialization boundary**: Telegram client MUST stay inside the Durable Object - it cannot be serialized.

### Environment Variables

Required in `.dev.vars` (local) or as Cloudflare secrets (production):
- `TELEGRAM_API_ID` - From https://my.telegram.org/apps
- `TELEGRAM_API_HASH` - From https://my.telegram.org/apps
- `TELEGRAM_PHONE` - Phone number with country code (e.g., `+1234567890`)
- `AUTH_SECRET_PATH` - Secret URL path for auth UI (also in `wrangler.jsonc` as a var)

### MCP Tools (100+ Total)

All tools are organized into modular files in `src/tools/`. Each tool:
1. Accepts parameters via Zod schemas
2. Gets the Telegram client synchronously (inside the DO)
3. Returns MCP response format: `{ content: [{ type: "text", text: "..." }] }`
4. Handles errors with `formatError()` helper

**Tool Categories:**
- **Chats**: `get_dialogs`, `get_chat_info`, `create_group`, `add_chat_members`, etc.
- **Messages**: `send_message`, `edit_message`, `delete_message`, `get_messages`, etc.
- **Media**: `download_media`, `send_file`, `send_voice`, `get_media_info`, etc.
- **Contacts**: `list_contacts`, `add_contact`, `delete_contact`, `block_user`, etc.
- **Admin**: `promote_admin`, `ban_user`, `kick_user`, `pin_message`, etc.
- **Search**: `search_dialogs`, `search_global`, `message_from_link`, etc.
- **Misc**: `get_me`, `forward_messages`, `mark_read`, etc.

### Authentication Flow

1. User visits `/{AUTH_SECRET_PATH}` (from `env.AUTH_SECRET_PATH`)
2. Web UI calls `/{AUTH_SECRET_PATH}/start` (POST) → triggers `TelegramClientWrapper.startAuth()`
3. Telegram sends verification code to phone
4. User submits code (+ optional 2FA password) to `/{AUTH_SECRET_PATH}/verify` (POST)
5. Session string saved to Durable Objects SQLite via Drizzle ORM
6. `auth_state` in DB updated: `unauthenticated` → `awaiting_code` → `authenticated`

### Media Handling

**Download Flow:**
1. Tool calls `client.downloadMedia(message, { outputFile: undefined })`
2. Returns Buffer directly (no filesystem)
3. Buffer is stored in `mediaCache` Map with UUID
4. Returns URL: `/media/{uuid}` instead of base64
5. LLM gets lightweight JSON with URL
6. Media expires after 1 hour (automatic cleanup)

**Access:**
- `GET /media/{uuid}` serves cached media with proper Content-Type
- Returns 404 if media not found or expired

### Type System

- `worker-configuration.d.ts` - Auto-generated by `wrangler types`
- `custom-env.d.ts` - Extends `Cloudflare.Env` with custom secrets
- Both files are included in `tsconfig.json`

### Common Patterns

**Adding a new MCP tool:**
1. Choose appropriate file in `src/tools/` (or create new category)
2. Define tool using `server.tool(name, schema, handler)`
3. Use Zod schemas (`z.string()`, `z.number()`, etc.) for parameters
4. Call `const client = getClient()` (synchronous, inside DO)
5. Perform Telegram API operations
6. Return `{ content: [{ type: "text", text: "..." }] }`
7. Wrap in try/catch and use `formatError()` for errors

**Example:**
```typescript
server.tool(
  "my_tool",
  {
    param: z.string().describe("Parameter description"),
  },
  async ({ param }: { param: string }) => {
    try {
      const client = getClient();
      const result = await client.someMethod(param);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: formatError("CATEGORY", "my_tool", error) }],
      };
    }
  }
);
```

**Modifying authentication flow:**
- Update `src/telegram/client.ts` for auth logic
- Update `src/ui/auth.html` for UI changes
- Auth endpoints are in Durable Object's `fetch()` method

**Database schema changes:**
1. Modify `src/db/schema.ts`
2. Run `npm run db:generate` to create migration
3. Update Durable Object migration in `wrangler.jsonc` if needed

### Important Gotchas

- **Serialization**: Telegram client CANNOT cross the Durable Object boundary. Keep all client operations inside the DO.
- **getClient() is synchronous**: Since we're inside the DO, `getClient()` returns the client directly (not a Promise).
- **No filesystem**: Use `client.downloadMedia(message, { outputFile: undefined })` to get a Buffer instead of writing to disk.
- **Media URLs**: Always return `/media/{uuid}` URLs instead of base64 for images/videos to avoid overloading LLM context.
- **gramjs API differences**: gramjs uses `Api.messages.GetPeerDialogs` with `InputDialogPeer`, not raw entities.
- **Unread messages**: gramjs doesn't expose `msg.unread`. Use `!msg.out` to filter for incoming messages.
- **2FA password**: Use `Api.InputCheckPasswordSRP` with password buffer.
- **Session persistence**: StringSession is serialized to text and stored in `sessions` table.
- **Global search**: Use `Api.contacts.Search` for global search, not `client.getDialogs()`.

### Deployment Notes

- Before deploying: Update `AUTH_SECRET_PATH` in `wrangler.jsonc` to a secure random string
- Set secrets with: `wrangler secret put TELEGRAM_API_ID` (etc.)
- Durable Objects require migrations. See `wrangler.jsonc` `migrations` section.
- After first deploy, authenticate by visiting `https://your-worker.workers.dev/{AUTH_SECRET_PATH}`

### Testing Authentication Locally

1. Copy `.dev.vars.example` to `.dev.vars`
2. Add real Telegram API credentials
3. Start dev server: `npm run dev`
4. Visit `http://localhost:8787/telegram-auth-secret-change-me` (or your custom path)
5. Complete phone verification flow
6. Session persists in Durable Object storage

### Endpoints

- **`/`** - Root info page
- **`/mcp`** - MCP protocol endpoint (for MCP clients)
- **`/{AUTH_SECRET_PATH}`** - Authentication UI
- **`/{AUTH_SECRET_PATH}/status`** - Auth status check
- **`/{AUTH_SECRET_PATH}/start`** - Start auth flow
- **`/{AUTH_SECRET_PATH}/verify`** - Submit verification code
- **`/{AUTH_SECRET_PATH}/clear`** - Clear session
- **`/media/{uuid}`** - Serve cached media files

### Connecting MCP Clients

Configure your MCP client (Claude Desktop, Cursor, etc.) with:
```json
{
  "mcpServers": {
    "telegram": {
      "url": "http://localhost:8787/mcp"
    }
  }
}
```

For production deployment, use your Workers URL:
```json
{
  "mcpServers": {
    "telegram": {
      "url": "https://your-worker.workers.dev/mcp"
    }
  }
}
```
