#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'

import { logger, parseSlackUrl } from '../utils/index.js'

import { SlackAPI } from './slackApi.js'

// Initialize Slack API
let slackApi: SlackAPI | null = null
try {
  slackApi = new SlackAPI()
  logger.info('Slack MCP server initialized successfully')
} catch (error) {
  logger.error(`Failed to initialize Slack API: ${error}`)
}

// Create MCP server
const server = new Server(
  {
    name: 'slack-mcp-node',
    version: '3.2.0',
  },
  {
    capabilities: {
      tools: {},
    },
  },
)

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'slack_get_channel_messages',
        description: 'Get recent messages from a specific Slack channel',
        inputSchema: {
          type: 'object',
          properties: {
            channel: {
              type: 'string',
              description: 'Channel name or ID (e.g., "general" or "C1234567890")',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of messages to return (default: 50, max: 1000)',
              default: 50,
            },
            oldest: { type: 'string', description: 'Start time for messages (Unix timestamp)' },
            latest: { type: 'string', description: 'End time for messages (Unix timestamp)' },
          },
          required: ['channel'],
        },
      },
      {
        name: 'slack_get_channel_messages_from_bot',
        description: 'Get recent bot messages from a specific Slack channel',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel name or ID' },
            limit: {
              type: 'number',
              description: 'Maximum number of messages to return',
              default: 50,
            },
            oldest: { type: 'string', description: 'Start time for messages (Unix timestamp)' },
            latest: { type: 'string', description: 'End time for messages (Unix timestamp)' },
          },
          required: ['channel'],
        },
      },
      {
        name: 'slack_get_thread_messages',
        description: 'Get messages from a specific Slack thread',
        inputSchema: {
          type: 'object',
          properties: {
            channel: {
              type: 'string',
              description: 'Channel name or ID where the thread exists',
            },
            thread_ts: {
              type: 'string',
              description: 'Timestamp of the parent message that started the thread',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of messages to return',
              default: 50,
            },
          },
          required: ['channel', 'thread_ts'],
        },
      },
      {
        name: 'slack_list_channels',
        description: 'List available Slack channels with pagination',
        inputSchema: {
          type: 'object',
          properties: {
            include_private: {
              type: 'boolean',
              description: 'Whether to include private channels',
              default: true,
            },
            limit: {
              type: 'number',
              description: 'Maximum number of channels to return per page',
              default: 50,
            },
            cursor: { type: 'string', description: 'Pagination cursor for fetching next page' },
          },
        },
      },
      {
        name: 'slack_get_user_info',
        description: 'Get information about a specific Slack user',
        inputSchema: {
          type: 'object',
          properties: {
            user_id: { type: 'string', description: 'Slack user ID (e.g., "U1234567890")' },
          },
          required: ['user_id'],
        },
      },
      {
        name: 'slack_list_users',
        description: 'List users in the Slack workspace with pagination',
        inputSchema: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Maximum number of users to return per page',
              default: 50,
            },
            cursor: { type: 'string', description: 'Pagination cursor for fetching next page' },
          },
        },
      },
      {
        name: 'slack_get_workspace_info',
        description: 'Get information about the Slack workspace',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'slack_get_channel_info',
        description: 'Get detailed information about a specific Slack channel',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel name or ID' },
          },
          required: ['channel'],
        },
      },
      {
        name: 'slack_find_user_by_email',
        description: 'Find a Slack user by their email address',
        inputSchema: {
          type: 'object',
          properties: {
            email: { type: 'string', description: 'Email address of the user to find' },
          },
          required: ['email'],
        },
      },
      {
        name: 'slack_get_user_presence',
        description: 'Get the presence status of a Slack user',
        inputSchema: {
          type: 'object',
          properties: {
            user_id: { type: 'string', description: 'Slack user ID' },
          },
          required: ['user_id'],
        },
      },
      {
        name: 'slack_diagnose_channel_access',
        description: 'Diagnose channel access issues and test bot permissions',
        inputSchema: {
          type: 'object',
          properties: {
            channel_name: {
              type: 'string',
              description: 'Name of the channel to test access to',
            },
          },
          required: ['channel_name'],
        },
      },
      {
        name: 'slack_parse_slack_url',
        description: 'Parse a Slack message URL to extract channel ID and timestamp',
        inputSchema: {
          type: 'object',
          properties: {
            slack_url: { type: 'string', description: 'Full Slack message URL to parse' },
          },
          required: ['slack_url'],
        },
      },
      {
        name: 'slack_get_message_by_url',
        description: 'Get a specific Slack message by its URL',
        inputSchema: {
          type: 'object',
          properties: {
            slack_url: { type: 'string', description: 'Full Slack message URL' },
          },
          required: ['slack_url'],
        },
      },
      {
        name: 'slack_send_message',
        description: 'Send a message to a Slack channel',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel ID (e.g., "C1234567890")' },
            text: { type: 'string', description: 'The message text to send' },
            thread_ts: { type: 'string', description: 'Optional timestamp to reply to a thread' },
            unfurl_links: {
              type: 'boolean',
              description: 'Whether to unfurl links',
              default: true,
            },
            unfurl_media: {
              type: 'boolean',
              description: 'Whether to unfurl media',
              default: true,
            },
            username: { type: 'string', description: 'Custom username for the message' },
            icon_url: { type: 'string', description: 'Custom avatar URL' },
            icon_emoji: { type: 'string', description: 'Custom emoji avatar' },
          },
          required: ['channel', 'text'],
        },
      },
      {
        name: 'slack_send_thread_reply',
        description: 'Send a reply to a specific Slack thread',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel ID where the thread exists' },
            thread_ts: { type: 'string', description: 'Timestamp of the parent message' },
            text: { type: 'string', description: 'The reply text to send' },
            unfurl_links: { type: 'boolean', default: true },
            unfurl_media: { type: 'boolean', default: true },
            username: { type: 'string', description: 'Custom username' },
            icon_url: { type: 'string', description: 'Custom avatar URL' },
            icon_emoji: { type: 'string', description: 'Custom emoji avatar' },
          },
          required: ['channel', 'thread_ts', 'text'],
        },
      },
      {
        name: 'slack_send_direct_message',
        description: 'Send a direct message to a specific Slack user',
        inputSchema: {
          type: 'object',
          properties: {
            user_id: { type: 'string', description: 'Slack user ID' },
            text: { type: 'string', description: 'The message text to send' },
            unfurl_links: { type: 'boolean', default: true },
            unfurl_media: { type: 'boolean', default: true },
            username: { type: 'string' },
            icon_url: { type: 'string' },
            icon_emoji: { type: 'string' },
          },
          required: ['user_id', 'text'],
        },
      },
      {
        name: 'slack_update_message',
        description: 'Update an existing Slack message',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel ID where the message exists' },
            ts: { type: 'string', description: 'Timestamp of the message to update' },
            text: { type: 'string', description: 'The new text for the message' },
          },
          required: ['channel', 'ts', 'text'],
        },
      },
      {
        name: 'slack_delete_message',
        description: 'Delete a Slack message',
        inputSchema: {
          type: 'object',
          properties: {
            channel: { type: 'string', description: 'Channel ID where the message exists' },
            ts: { type: 'string', description: 'Timestamp of the message to delete' },
          },
          required: ['channel', 'ts'],
        },
      },
      {
        name: 'slack_search_messages',
        description: 'Search for messages across Slack workspace',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query string' },
            channel: { type: 'string', description: 'Optional channel name or ID' },
            user: { type: 'string', description: 'Optional user ID or email' },
            sort: {
              type: 'string',
              description: 'Sort order (score or timestamp)',
              default: 'score',
            },
            sort_dir: {
              type: 'string',
              description: 'Sort direction (desc or asc)',
              default: 'desc',
            },
            count: { type: 'number', description: 'Number of results per page', default: 20 },
            page: { type: 'number', description: 'Page number', default: 1 },
          },
          required: ['query'],
        },
      },
      {
        name: 'slack_search_public_messages',
        description: 'Search for messages in public channels only',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search query string' },
            channel: { type: 'string', description: 'Optional public channel name or ID' },
            user: { type: 'string', description: 'Optional user ID or email' },
            sort: { type: 'string', default: 'score' },
            sort_dir: { type: 'string', default: 'desc' },
            count: { type: 'number', default: 20 },
            page: { type: 'number', default: 1 },
          },
          required: ['query'],
        },
      },
    ],
  }
})

// Handle tool execution
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (!slackApi) {
    return {
      content: [{ type: 'text', text: JSON.stringify({ error: 'Slack API not initialized' }) }],
    }
  }

  const { name, arguments: args } = request.params as {
    name: string
    arguments: any
  }

  try {
    let result: any

    switch (name) {
      case 'slack_get_channel_messages':
        result = await slackApi.getChannelMessages(
          args.channel,
          args.limit,
          args.oldest,
          args.latest,
        )
        break

      case 'slack_get_channel_messages_from_bot':
        result = await slackApi.getChannelMessagesFromBot(
          args.channel,
          args.limit,
          args.oldest,
          args.latest,
        )
        break

      case 'slack_get_thread_messages':
        result = await slackApi.getThreadMessages(args.channel, args.thread_ts, args.limit)
        break

      case 'slack_list_channels':
        {
          const types =
            args.include_private !== false ? 'public_channel,private_channel' : 'public_channel'
          result = await slackApi.listChannels(types, args.limit, args.cursor)
        }
        break

      case 'slack_get_user_info':
        result = await slackApi.getUserInfo(args.user_id)
        break

      case 'slack_list_users':
        result = await slackApi.listUsers(args.limit, args.cursor)
        break

      case 'slack_get_workspace_info':
        result = await slackApi.getWorkspaceInfo()
        break

      case 'slack_get_channel_info':
        result = await slackApi.getChannelInfo(args.channel)
        break

      case 'slack_find_user_by_email':
        result = await slackApi.findUserByEmail(args.email)
        break

      case 'slack_get_user_presence':
        result = await slackApi.getUserPresence(args.user_id)
        break

      case 'slack_diagnose_channel_access':
        // Simplified diagnostic - just try to get channel info
        try {
          const channelInfo = await slackApi.getChannelInfo(args.channel_name)
          result = {
            channel_name: args.channel_name,
            diagnosis: {
              channel_found: !('error' in channelInfo),
              channel_info: channelInfo,
            },
          }
        } catch (error) {
          result = {
            channel_name: args.channel_name,
            error: `Diagnostic error: ${error}`,
          }
        }
        break

      case 'slack_parse_slack_url':
        {
          const parsed = parseSlackUrl(args.slack_url)
          if (parsed.error) {
            result = { error: parsed.error }
          } else {
            result = {
              channel_id: parsed.channel_id,
              timestamp: parsed.timestamp,
              full_url: args.slack_url,
              message: `Successfully parsed Slack URL. Channel ID: ${parsed.channel_id}, Timestamp: ${parsed.timestamp}`,
            }
          }
        }
        break

      case 'slack_get_message_by_url':
        {
          const parsed = parseSlackUrl(args.slack_url)
          if (parsed.error) {
            result = { error: parsed.error }
          } else {
            const messages = await slackApi.getChannelMessages(
              parsed.channel_id,
              10,
              parsed.timestamp,
              parsed.timestamp,
            )
            if (messages.error) {
              result = { error: messages.error }
            } else if (!messages.messages || messages.messages.length === 0) {
              result = { error: 'No messages found at the specified timestamp' }
            } else {
              const targetMessage = messages.messages.find((m) => m.timestamp === parsed.timestamp)
              result = {
                message: targetMessage || messages.messages[0],
                channel_id: parsed.channel_id,
                timestamp: parsed.timestamp,
                url: args.slack_url,
              }
            }
          }
        }
        break

      case 'slack_send_message':
        if (!args.text || args.text.trim() === '') {
          result = { error: 'Message text cannot be empty' }
        } else {
          result = await slackApi.sendMessage(
            args.channel,
            args.text,
            args.thread_ts,
            args.unfurl_links,
            args.unfurl_media,
            args.username,
            args.icon_url,
            args.icon_emoji,
          )
        }
        break

      case 'slack_send_thread_reply':
        if (!args.text || args.text.trim() === '') {
          result = { error: 'Message text cannot be empty' }
        } else if (!args.thread_ts) {
          result = { error: 'Thread timestamp is required for thread replies' }
        } else {
          result = await slackApi.sendThreadReply(
            args.channel,
            args.thread_ts,
            args.text,
            args.unfurl_links,
            args.unfurl_media,
            args.username,
            args.icon_url,
            args.icon_emoji,
          )
        }
        break

      case 'slack_send_direct_message':
        if (!args.text || args.text.trim() === '') {
          result = { error: 'Message text cannot be empty' }
        } else if (!args.user_id) {
          result = { error: 'User ID is required for direct messages' }
        } else {
          result = await slackApi.sendDirectMessage(
            args.user_id,
            args.text,
            args.unfurl_links,
            args.unfurl_media,
            args.username,
            args.icon_url,
            args.icon_emoji,
          )
        }
        break

      case 'slack_update_message':
        if (!args.text || args.text.trim() === '') {
          result = { error: 'Message text cannot be empty' }
        } else if (!args.ts) {
          result = { error: 'Message timestamp is required for updates' }
        } else {
          result = await slackApi.updateMessage(args.channel, args.ts, args.text)
        }
        break

      case 'slack_delete_message':
        if (!args.ts) {
          result = { error: 'Message timestamp is required for deletion' }
        } else {
          result = await slackApi.deleteMessage(args.channel, args.ts)
        }
        break

      case 'slack_search_messages':
        if (!args.query || args.query.trim() === '') {
          result = { error: 'Search query cannot be empty' }
        } else {
          result = await slackApi.searchMessages(
            args.query,
            args.channel,
            args.user,
            args.sort,
            args.sort_dir,
            args.count,
            args.page,
          )
        }
        break

      case 'slack_search_public_messages':
        if (!args.query || args.query.trim() === '') {
          result = { error: 'Search query cannot be empty' }
        } else {
          result = await slackApi.searchPublicMessages(
            args.query,
            args.channel,
            args.user,
            args.sort,
            args.sort_dir,
            args.count,
            args.page,
          )
        }
        break

      default:
        result = { error: `Unknown tool: ${name}` }
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    }
  } catch (error) {
    return {
      content: [{ type: 'text', text: JSON.stringify({ error: String(error) }) }],
      isError: true,
    }
  }
})

// Start the server
async function main() {
  const transport = new StdioServerTransport()
  await server.connect(transport)
  logger.info('Slack MCP server running on stdio')
}

main().catch((error) => {
  logger.error(`Server error: ${error}`)
  process.exit(1)
})
