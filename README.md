# Slack MCP Node.js - Programmatic Slack Workspace Access Tool

Slack MCP Node.js provides comprehensive programmatic access to Slack workspace data via an MCP server built with Node.js and TypeScript. It enables both reading and writing operations - from retrieving messages and user information to sending messages, managing threads, and handling direct communications. Built with AI assistants in mind, this tool offers robust error handling, comprehensive logging, and seamless integration with the Model Context Protocol.

This is a **complete Node.js/TypeScript port** of the Python slack-mcp project, offering identical functionality with improved type safety and modern async/await patterns.

## Features

### 🔍 **Read Operations**

- **Message Reading**: Retrieve messages from public and private channels with configurable limits
- **Thread Support**: Access complete conversation threads and message history
- **User Intelligence**: Get detailed user profiles, presence status, and workspace metadata
- **Channel Discovery**: List all accessible channels with detailed information and access diagnostics
- **Message Search**: Search for messages across channels using keywords and filters (requires user token)
- **URL Parsing**: Parse Slack message URLs to extract channel IDs and timestamps
- **Message Retrieval**: Get specific messages by URL or timestamp

### ✍️ **Write Operations**

- **Message Sending**: Post messages to any channel the bot has access to
- **Thread Management**: Reply to existing threads and maintain conversation context
- **Direct Communication**: Send private messages to individual users or groups
- **Message Control**: Edit and delete messages as needed
- **Custom Branding**: Send messages with custom usernames and avatars (requires `chat:write:customize` scope)
- **Message Updates**: Modify existing messages with new content
- **Message Deletion**: Remove messages from channels and threads

### 🔧 **Advanced Features**

- **Dual Token Support**: Bot token for basic operations, user token for enhanced search
- **Channel Access Diagnostics**: Test and troubleshoot bot permissions in channels
- **Comprehensive Error Handling**: Detailed error messages and troubleshooting guidance
- **Flexible Search**: Full workspace search or public channels only
- **URL Integration**: Direct message access via Slack URLs
- **TypeScript Support**: Full type safety and IntelliSense support

## Prerequisites

- **Node.js 18.0.0 or higher**
- Slack workspace access
- Slack bot with appropriate permissions
- **Important**: The bot must be added to any channel you want to access
- **User OAuth Token (xoxp-) with search scopes** (required for search functionality)

## Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Project

```bash
npm run build
```

### 3. Create Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps)
2. Click "Create New App" → "From scratch"
3. Give it a name and select your workspace
4. Go to "OAuth & Permissions" in the sidebar
5. Add these **Bot Token Scopes**:

   **Channel Access:**

   - `channels:read` - Read public channel information
   - `channels:history` - Read public channel messages
   - `groups:read` - Read private channel information
   - `groups:history` - Read private channel messages
   - `mpim:read` - Read group direct messages
   - `mpim:history` - Read group direct message history
   - `im:read` - Read direct messages
   - `im:history` - Read direct message history

   **User & Workspace:**

   - `users:read` - Read user information
   - `users:read.email` - Read user email addresses
   - `users:read.presence` - Read user presence/status
   - `team:read` - Read workspace information

   **Message Operations:**

   - `chat:write` - Send messages to channels (required for all message operations)
   - `chat:write.public` - Send messages to public channels
   - `im:write` - Send direct messages to users
   - `mpim:write` - Send messages to group direct messages
   - `chat:write:customize` - Send messages with custom username and avatar (optional)

   **Additional Permissions:**

   - `channels:join` - Join public channels
   - `groups:write` - Join private channels (if invited)
   - `links:read` - Read links shared in channels

6. Add these **User Token Scopes**:

   **Search Permissions:**

   - `search:read` - Search messages and files across all accessible channels
   - `search:read.public` - Search public channels only (alternative to search:read)

7. Click "Install to Workspace"
8. Copy the **"Bot User OAuth Token"** (starts with `xoxb-`)
9. Copy the **"User OAuth Token"** (starts with `xoxp-`)

### 4. Configure Environment Variables

Create a `.env` file in the project root:

```bash
# Bot token (required for basic functionality)
SLACK_BOT_TOKEN=xoxb-your-bot-token-here

# User token (required for search functionality)
SLACK_USER_TOKEN=xoxp-your-user-token-here
```

### 5. Run the MCP Server

```bash
# Development mode with watch
npm run dev

# Production mode
npm start
```

### 6. Add Bot to Channels

**Important**: The bot must be added to any channel you want to access. You can do this by:

1. **For public channels**: The bot can join automatically if it has the `channels:join` scope
2. **For private channels**: Someone with admin rights must invite the bot using `/invite @YourBotName`
3. **Verify access**: Use the `slack_diagnose_channel_access` tool to check if the bot can access a specific channel

## Usage

### Available Tools

All 21 tools from the Python version are implemented:

#### Read Operations

1. **`slack_get_channel_messages`** - Get recent messages from a channel
2. **`slack_get_channel_messages_from_bot`** - Get bot messages from a channel
3. **`slack_get_thread_messages`** - Get messages from a thread
4. **`slack_list_channels`** - List all channels with pagination
5. **`slack_get_user_info`** - Get user information by ID
6. **`slack_list_users`** - List all users with pagination
7. **`slack_get_workspace_info`** - Get workspace information
8. **`slack_get_channel_info`** - Get channel details
9. **`slack_find_user_by_email`** - Find user by email
10. **`slack_get_user_presence`** - Get user presence status
11. **`slack_diagnose_channel_access`** - Diagnose access issues
12. **`slack_parse_slack_url`** - Parse Slack message URLs
13. **`slack_get_message_by_url`** - Get message by URL

#### Write Operations

14. **`slack_send_message`** - Send message to channel
15. **`slack_send_thread_reply`** - Reply to thread
16. **`slack_send_direct_message`** - Send DM to user
17. **`slack_update_message`** - Update existing message
18. **`slack_delete_message`** - Delete message

#### Search Operations

19. **`slack_search_messages`** - Search all channels (requires user token)
20. **`slack_search_public_messages`** - Search public channels only

### Example Usage with MCP Client

```typescript
// Get channel messages
await callTool('slack_get_channel_messages', {
  channel: 'C1234567890',
  limit: 20,
})

// Send a message
await callTool('slack_send_message', {
  channel: 'C1234567890',
  text: 'Hello from Node.js MCP!',
  username: 'Custom Bot',
  icon_emoji: ':robot_face:',
})

// Search messages
await callTool('slack_search_messages', {
  query: 'project update',
  channel: 'general',
  count: 10,
})
```

## Project Structure

```
slack-mcp-node/
├── src/
│   ├── index.ts          # Main MCP server implementation
│   └── slackApi.ts       # Slack API wrapper class
├── dist/                 # Compiled JavaScript output
├── package.json
├── tsconfig.json
├── .env                  # Environment variables (create this)
└── README.md
```

## Development

### Scripts

- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Run the compiled server
- `npm run dev` - Run in development mode with auto-reload
- `npm run watch` - Watch mode for development

### Type Safety

This implementation is fully typed using TypeScript, providing:

- IntelliSense support in IDEs
- Compile-time type checking
- Better refactoring capabilities
- Self-documenting code

## Differences from Python Version

While functionally identical, this Node.js version offers:

✅ **Better Performance**: V8 engine optimizations
✅ **Type Safety**: Full TypeScript support
✅ **Modern Async**: Native async/await patterns
✅ **Smaller Footprint**: Lighter runtime compared to Python
✅ **NPM Ecosystem**: Access to Node.js packages
✅ **Easy Deployment**: Simple containerization

## Troubleshooting

### Common Issues

1. **"SLACK_BOT_TOKEN environment variable is required"**

   - Create a `.env` file with your tokens
   - Ensure the token starts with `xoxb-`
   - Restart the server after adding variables

2. **"Failed to get channel history"**

   - The bot might not be in that channel
   - Add the bot to the channel: `/invite @YourBotName`
   - Check if the channel is archived

3. **"Channel not found"**

   - Verify the channel ID is correct
   - Make sure the bot has access to the channel
   - Use `slack_diagnose_channel_access` to troubleshoot

4. **Permission errors**

   - Check that all required scopes are added to your Slack app
   - Reinstall the app to your workspace after adding scopes
   - Verify the bot is added to channels you want to access

5. **"SLACK_USER_TOKEN environment variable is required"**
   - Search operations require a user token
   - Add the `search:read` or `search:read.public` scope
   - Reinstall the app and copy the user token to `.env`

## License

MIT

## Author

Divyansh Gupta <divyansh_gupta@intuit.com>

## Version

3.2.0 - Complete Node.js/TypeScript port with all features from Python version
