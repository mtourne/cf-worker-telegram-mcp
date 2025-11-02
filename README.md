# Telegram MCP Server for Cloudflare Workers

> ⚠️ **SECURITY WARNING**: This server currently does NOT implement OAuth or authentication for MCP clients. Once deployed, anyone with access to your worker URL can access your Telegram account through the MCP tools. **OAuth authentication must be added before deploying to production** to prevent unauthorized access to your private Telegram content. Use the `AUTH_SECRET_PATH` as a temporary security measure, but implement proper OAuth for production use.

A Model Context Protocol (MCP) server that provides AI agents with full access to Telegram messaging capabilities. Built with gramjs and designed to run on Cloudflare Workers with Durable Objects for state persistence.

## Features

- **Full Telegram API Access**: Send messages, read conversations, manage chats, download media
- **100+ MCP Tools**: Comprehensive Telegram integration across 7 categories
- **Authentication**: Web-based phone code verification flow with 2FA support
- **Cloudflare Workers**: Runs on the edge with Durable Objects for session storage
- **Drizzle ORM**: Type-safe database operations with SQLite
- **Media Caching**: Downloaded media served via URLs (no base64 context overload)
- **No Filesystem**: In-memory Buffer-based media handling for Workers compatibility

## MCP Tools

The server provides **100+ tools** organized into 7 categories:

### Chat & Group Management (17 tools)
- `get_dialogs` - Get paginated list of chats with filters
- `get_chat_info` - Get detailed chat information
- `create_group` - Create a new group chat
- `create_channel` - Create a channel or supergroup
- `leave_chat` - Leave a group or channel
- `add_chat_members` - Add members to a chat
- `remove_chat_member` - Remove a member from chat
- `archive_chat` / `unarchive_chat` - Archive management
- And more...

### Messaging (15 tools)
- `send_message` - Send text messages with optional reply/file
- `get_messages` - Get messages with advanced filtering
- `edit_message` - Edit sent messages
- `delete_message` - Delete one or more messages
- `forward_messages` - Forward messages between chats
- `search_messages` - Search messages with filters
- `pin_message` / `unpin_message` - Message pinning
- `mark_as_read` - Mark messages as read
- And more...

### Media Handling (7 tools)
- `download_media` - Download media as cached URLs (not base64!)
- `send_file` - Send files to a chat
- `send_voice` - Send voice messages
- `send_sticker` - Send stickers
- `send_gif` - Send GIF animations
- `get_media_info` - Get media metadata
- `get_gif_search` - Search for GIFs

### Contact Management (14 tools)
- `list_contacts` - List all contacts
- `search_contacts` - Search contacts
- `add_contact` / `delete_contact` - Contact management
- `block_user` / `unblock_user` - User blocking
- `get_blocked_users` - List blocked users
- `import_contacts` / `export_contacts` - Bulk operations
- `get_me` - Get current user info
- And more...

### Group Administration (15 tools)
- `get_participants` - Get chat participants with filters
- `get_admins` - Get administrators
- `invite_to_group` - Invite users
- `promote_admin` / `demote_admin` - Admin management
- `ban_user` / `unban_user` - User moderation
- `edit_chat_title` / `edit_chat_photo` - Chat customization
- `get_invite_link` - Get/create invite links
- And more...

### Profile & Privacy (8 tools)
- `update_profile` - Update user profile
- `set_profile_photo` / `delete_profile_photo` - Profile photos
- `get_privacy_settings` / `set_privacy_settings` - Privacy control
- `mute_chat` / `unmute_chat` - Notification control
- `list_topics` - Forum topics
- And more...

### Search & Discovery (6 tools)
- `search_dialogs` - Search chats and users
- `search_global` - Global Telegram search
- `message_from_link` - Parse Telegram links
- `resolve_username` - Resolve usernames
- And more...

## Setup

### 1. Get Telegram API Credentials

1. Go to https://my.telegram.org/apps
2. Log in with your phone number
3. Create a new application
4. Save your `API ID` and `API Hash`

### 2. Configure Environment Variables

Create a `.dev.vars` file (copy from `.dev.vars.example`):

```bash
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars` with your credentials:

```env
TELEGRAM_API_ID=your_api_id_here
TELEGRAM_API_HASH=your_api_hash_here
TELEGRAM_PHONE=+1234567890
AUTH_SECRET_PATH=telegram-auth-secret-change-me
```

**Important**: Change `AUTH_SECRET_PATH` to a random string for security.

### 3. Install Dependencies

```bash
npm install
```

### 4. Start Development Server

```bash
npm run dev
```

The server will start at `http://localhost:8787`

### 5. Authenticate with Telegram

1. Visit `http://localhost:8787/your-secret-path` (use your `AUTH_SECRET_PATH`)
2. Click "Start Authentication"
3. Check your Telegram app for the verification code
4. Enter the code in the web UI
5. If you have 2FA enabled, enter your password as well

Once authenticated, the session is saved in the Durable Object's SQLite database and will persist across restarts.

## Deployment

> ⚠️ **BEFORE DEPLOYING**: Implement OAuth authentication to protect your Telegram account. The current implementation only uses `AUTH_SECRET_PATH` which is not sufficient for production security.

### Deploy to Cloudflare Workers

1. Set up secrets in Cloudflare:

```bash
wrangler secret put TELEGRAM_API_ID
wrangler secret put TELEGRAM_API_HASH
wrangler secret put TELEGRAM_PHONE
```

2. Update `AUTH_SECRET_PATH` in `wrangler.jsonc` to a long, random string

3. Deploy:

```bash
npm run deploy
```

4. Authenticate by visiting: `https://your-worker.workers.dev/your-secret-path`

## Usage

### With Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "telegram": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "http://localhost:8787/mcp"
      ]
    }
  }
}
```

For production, use your deployed worker URL:

```json
{
  "mcpServers": {
    "telegram": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "https://your-worker.workers.dev/mcp"
      ]
    }
  }
}
```

> 📝 **Note**: The endpoint is `/mcp`, not `/sse`. The server uses the standard MCP protocol via `createMcpHandler`.

Restart Claude Desktop and the Telegram tools will be available.

### With Other MCP Clients

Configure your MCP client to connect to:
- **Local**: `http://localhost:8787/mcp`
- **Production**: `https://your-worker.workers.dev/mcp`

## API Endpoints

- **`/`** - Root info page
- **`/mcp`** - MCP protocol endpoint (for MCP clients)
- **`/{AUTH_SECRET_PATH}`** - Authentication web UI
- **`/{AUTH_SECRET_PATH}/status`** - Get authentication status (JSON)
- **`/{AUTH_SECRET_PATH}/start`** - Start authentication flow (POST)
- **`/{AUTH_SECRET_PATH}/verify`** - Submit verification code (POST)
- **`/{AUTH_SECRET_PATH}/clear`** - Clear session (POST)
- **`/media/{uuid}`** - Serve cached media files

## Development

### Type Checking

```bash
npm run type-check
```

### Format Code

```bash
npm run format
```

### Lint and Fix

```bash
npm run lint:fix
```

### Generate Cloudflare Types

```bash
npm run cf-typegen
```

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│              Cloudflare Worker (Proxy)                   │
│                                                          │
│  Routes requests to Durable Object:                      │
│  - /mcp → DO                                             │
│  - /{AUTH_SECRET_PATH}/* → /auth/* (rewritten to DO)    │
│  - /media/* → DO                                         │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│        TelegramMCPSession Durable Object                 │
│  ┌───────────────────────────────────────────────────┐  │
│  │  TelegramClientWrapper (gramjs)                   │  │
│  │  - StringSession persistence                      │  │
│  │  - Authentication flow                            │  │
│  │  - Telegram API calls                             │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Drizzle ORM + SQLite (DO Storage)                │  │
│  │  - Session storage                                │  │
│  │  - Auth state tracking                            │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │  MCP Server (100+ tools)                          │  │
│  │  - createMcpHandler integration                   │  │
│  │  - All tools registered on initialization         │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │  Media Cache (Map<UUID, Buffer>)                  │  │
│  │  - In-memory media storage                        │  │
│  │  - 1-hour expiration                              │  │
│  │  - Served via /media/{uuid}                       │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
           │                    │                 │
           ▼                    ▼                 ▼
    Claude Desktop       Custom MCP Client    Direct HTTP
```

## Technical Details

### Session Management

- Uses gramjs `StringSession` for session persistence
- Session string is stored in Durable Objects SQLite database via Drizzle ORM
- Single global Durable Object instance (`telegram-mcp-global`)
- Survives worker restarts and redeployments

### Media Downloads

- **No filesystem**: Media downloaded directly as Buffers in memory
- Stored in `mediaCache` Map with UUID keys
- Served via `/media/{uuid}` URLs (not base64!)
- Automatically expires after 1 hour
- Prevents context overload for LLMs
- Works with all Telegram media types (photos, videos, documents, voice)

### Authentication Flow

1. Server starts → checks for existing session in DB
2. If no session → user visits auth UI at `/{AUTH_SECRET_PATH}`
3. Auth UI triggers phone code send
4. User enters code (and optional 2FA password)
5. Session string saved to DB
6. Client stays authenticated

### Durable Object Architecture

All state lives inside the `TelegramMCPSession` Durable Object:
- **Telegram Client**: Cannot be serialized, must stay inside DO
- **MCP Server**: Created once during initialization
- **Media Cache**: In-memory Map for downloaded media
- **Database**: Drizzle ORM with SQLite backing

The main worker is just a simple proxy that routes requests to the Durable Object.

### Node.js Compatibility

The worker runs with `nodejs_compat` flag enabled for Buffer support and gramjs compatibility.

## Troubleshooting

### "Client not initialized" errors

Make sure you've authenticated by visiting the auth UI at `/{AUTH_SECRET_PATH}`

### "Missing Telegram credentials" error

Check that your `.dev.vars` file has all required variables set, or that secrets are configured in Cloudflare for production.

### Authentication fails

- Double-check your API ID and API Hash from my.telegram.org
- Ensure phone number includes country code (e.g., `+1234567890`)
- If you have 2FA enabled, make sure to enter your password

### Session expires

Re-authenticate by visiting the auth UI. The new session will be saved automatically.

### Media download returns 404

Media URLs expire after 1 hour. Download the media again to get a fresh URL.

### 409 Conflict errors on /mcp

This was an issue in earlier versions. The current implementation uses `createMcpHandler` which properly manages transport state.

## Security Considerations

🚨 **CRITICAL**: Before deploying to production:

1. **Implement OAuth**: Add proper OAuth authentication to protect the `/mcp` endpoint
2. **Secure AUTH_SECRET_PATH**: Use a long, random string (not the default!)
3. **Rate Limiting**: Consider adding rate limits to prevent abuse
4. **IP Whitelisting**: Consider restricting access to known IPs
5. **Audit Logs**: Consider logging all MCP tool calls for security auditing

The current implementation provides basic security via `AUTH_SECRET_PATH` but this is **not sufficient for production** where your Telegram account would be accessible to anyone with the worker URL.

## License

MIT

---

**Disclaimer**: This is an open-source project provided as-is. Users are responsible for implementing proper security measures before deploying to production. The authors are not responsible for any unauthorized access or misuse of deployed instances.
