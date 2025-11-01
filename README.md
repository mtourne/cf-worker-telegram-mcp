# Telegram MCP Server for Cloudflare Workers

A Model Context Protocol (MCP) server that provides AI agents with full access to Telegram messaging capabilities. Built with gramjs and designed to run on Cloudflare Workers with Durable Objects for state persistence.

## Features

- **Full Telegram API Access**: Send messages, read conversations, manage drafts, download media
- **Authentication**: Web-based phone code verification flow
- **Cloudflare Workers**: Runs on the edge with Durable Objects for session storage
- **Drizzle ORM**: Type-safe database operations with SQLite
- **Media Support**: Download photos, videos, and documents as base64-encoded data

## MCP Tools

The server provides **70+ tools** for comprehensive Telegram interaction:

### Chat & Group Management (8 tools)
- `get_chats` - Get paginated list of chats
- `list_chats` - List chats filtered by type (user/group/channel/supergroup)
- `get_chat` - Get detailed chat information with participants and last message
- `create_group` - Create a new group chat
- `create_channel` - Create a channel or supergroup
- `leave_chat` - Leave a group or channel
- `archive_chat` - Archive a chat
- `unarchive_chat` - Unarchive a chat

### Messaging (12 tools)
- `get_messages` - Get messages with pagination and filtering
- `list_messages` - List messages with date filtering and search
- `send_message` - Send a text message with optional reply
- `reply_to_message` - Reply to a specific message
- `edit_message` - Edit a sent message
- `delete_message` - Delete one or more messages
- `forward_message` - Forward messages between chats
- `search_messages` - Search messages in a chat with media filters
- `get_message_context` - Get surrounding messages for context
- `pin_message` - Pin a message in a chat
- `unpin_message` - Unpin messages
- `mark_as_read` - Mark messages as read

### Media Handling (7 tools)
- `send_file` - Send files to a chat
- `download_media` - Download media as base64-encoded data
- `send_voice` - Send voice messages
- `send_sticker` - Send stickers
- `get_media_info` - Get information about media in a message
- `send_gif` - Send GIF animations
- `get_gif_search` - Search for GIFs via inline bot

### Contact Management (14 tools)
- `list_contacts` - List all contacts
- `search_contacts` - Search contacts by query
- `get_contact_ids` - Get contact IDs and names
- `add_contact` - Add a new contact
- `delete_contact` - Remove a contact
- `block_user` - Block a user
- `unblock_user` - Unblock a user
- `get_direct_chat_by_contact` - Get DM chat with a contact
- `get_contact_chats` - Get common chats with a contact
- `get_last_interaction` - Get last interaction with a contact
- `import_contacts` - Import multiple contacts
- `export_contacts` - Export all contacts
- `get_blocked_users` - List blocked users
- `get_me` - Get current user information

### Group Administration (15 tools)
- `get_participants` - Get channel/group participants with filters
- `get_admins` - Get administrators of a chat
- `get_banned_users` - Get banned users from a chat
- `invite_to_group` - Invite users to a group
- `promote_admin` - Promote user to admin with custom rights
- `demote_admin` - Demote an administrator
- `ban_user` - Ban user from chat
- `unban_user` - Unban a user
- `edit_chat_title` - Change chat title
- `edit_chat_photo` - Change chat photo
- `delete_chat_photo` - Remove chat photo
- `get_invite_link` - Get chat invite link
- `export_chat_invite` - Export new invite link
- `join_chat_by_link` - Join chat via invite link
- `import_chat_invite` - Import and join via invite

### Topics, Profile & Privacy (8 tools)
- `list_topics` - List forum topics in a chat
- `update_profile` - Update user profile (name, bio)
- `set_profile_photo` - Set profile photo
- `delete_profile_photo` - Delete profile photos
- `get_privacy_settings` - Get privacy settings for various keys
- `set_privacy_settings` - Set privacy settings (phone, last seen, etc.)
- `mute_chat` - Mute notifications for a chat
- `unmute_chat` - Unmute notifications

### Search & Bots (6 tools)
- `search_public_chats` - Search for public chats and users
- `resolve_username` - Resolve username to entity info
- `get_bot_info` - Get bot information and commands
- `get_sticker_sets` - Get and search sticker sets
- `get_history` - Get enhanced message history
- `set_bot_commands` - Set bot commands (for bot accounts)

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
AUTH_SECRET_PATH=telegram-auth-secret-path-change-me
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

### Deploy to Cloudflare Workers

1. Set up secrets in Cloudflare:

```bash
wrangler secret put TELEGRAM_API_ID
wrangler secret put TELEGRAM_API_HASH
wrangler secret put TELEGRAM_PHONE
```

2. Update `AUTH_SECRET_PATH` in `wrangler.jsonc`

3. Deploy:

```bash
npm run deploy
```

4. Authenticate by visiting: `https://your-worker.workers.dev/your-secret-path`

## Usage

### With Claude Desktop

Install the `mcp-remote` proxy:

```bash
npm install -g mcp-remote
```

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "telegram": {
      "command": "npx",
      "args": [
        "mcp-remote",
        "http://localhost:8787/sse"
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
        "https://your-worker.workers.dev/sse"
      ]
    }
  }
}
```

Restart Claude Desktop and the Telegram tools will be available.

### With Cloudflare AI Playground

1. Go to https://playground.ai.cloudflare.com/
2. Enter your deployed MCP server URL: `https://your-worker.workers.dev/sse`
3. Use the Telegram tools directly from the playground

## API Endpoints

- `/sse` - MCP SSE endpoint (for remote MCP clients)
- `/mcp` - MCP HTTP endpoint
- `/{AUTH_SECRET_PATH}` - Authentication web UI
- `/{AUTH_SECRET_PATH}/status` - Get authentication status (JSON)
- `/{AUTH_SECRET_PATH}/start` - Start authentication flow (POST)
- `/{AUTH_SECRET_PATH}/verify` - Submit verification code (POST)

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
│                  Cloudflare Worker                       │
│  ┌───────────────────────────────────────────────────┐  │
│  │          TelegramMCP Durable Object               │  │
│  │  ┌─────────────────────────────────────────────┐  │  │
│  │  │  TelegramClientWrapper (gramjs)             │  │  │
│  │  │  - StringSession management                 │  │  │
│  │  │  - Authentication flow                      │  │  │
│  │  │  - Telegram API calls                       │  │  │
│  │  └─────────────────────────────────────────────┘  │  │
│  │  ┌─────────────────────────────────────────────┐  │  │
│  │  │  Drizzle ORM + SQLite (DO Storage)          │  │  │
│  │  │  - Session storage                          │  │  │
│  │  │  - Auth state tracking                      │  │  │
│  │  └─────────────────────────────────────────────┘  │  │
│  │  ┌─────────────────────────────────────────────┐  │  │
│  │  │  MCP Tools (70+ tools)                      │  │  │
│  │  │  - Chats, messages, media, contacts         │  │  │
│  │  │  - Admin, profile, search, bots             │  │  │
│  │  └─────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
           │                    │                 │
           ▼                    ▼                 ▼
    Claude Desktop      AI Playground      Custom MCP Client
```

## Technical Details

### Session Management

- Uses gramjs `StringSession` for session persistence
- Session string is stored in Durable Objects SQLite database via Drizzle ORM
- Single global Durable Object instance (`telegram-mcp-global`)
- Survives worker restarts and redeployments

### Media Downloads

- Files are downloaded to `/tmp` (Cloudflare Workers Node.js emulation)
- Converted to base64 for transport to LLMs
- Automatically cleaned up after download
- Supports photos, videos, and documents

### Authentication Flow

1. Server starts → checks for existing session in DB
2. If no session → user visits auth UI
3. Auth UI triggers phone code send
4. User enters code (and optional 2FA password)
5. Session string saved to DB
6. Client stays authenticated

### Node.js Compatibility

The worker runs with `nodejs_compat` flag enabled, providing:
- `/tmp` filesystem for media downloads
- Full Node.js APIs used by gramjs
- `node:fs/promises` and `node:path` modules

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

## License

MIT
