import {
  ChatDeleteResponse,
  ChatPostMessageResponse,
  ChatUpdateResponse,
  ConversationsHistoryResponse,
  ConversationsInfoResponse,
  ConversationsListResponse,
  ConversationsRepliesResponse,
  LogLevel,
  SearchMessagesResponse,
  TeamInfoResponse,
  UsersGetPresenceResponse,
  UsersInfoResponse,
  UsersListResponse,
  UsersLookupByEmailResponse,
  WebClient,
} from '@slack/web-api'

import type {
  ChannelData,
  ChannelInfoData,
  ChannelMessagesResponse,
  ChannelsListResponse,
  MessageData,
  MessageSendResponse,
  PresenceData,
  SearchResult,
  ThreadMessagesResponse,
  UserData,
  UsersListResponseData,
  WorkspaceData,
} from '../types/slack.js'
import { logger } from '../utils/index.js'

export class SlackAPI {
  private client: WebClient
  private userClient: WebClient | null = null
  private token: string
  private userToken: string | null = null

  constructor(token?: string) {
    this.token = token || process.env.SLACK_BOT_TOKEN || ''
    if (!this.token) {
      throw new Error('SLACK_BOT_TOKEN environment variable is required')
    }

    this.client = new WebClient(this.token, {
      logLevel: LogLevel.INFO,
    })

    // Check for user token for enhanced search capabilities
    this.userToken = process.env.SLACK_USER_TOKEN || null
    if (this.userToken) {
      this.userClient = new WebClient(this.userToken, {
        logLevel: LogLevel.INFO,
      })
      logger.info('Slack API initialized with both bot and user tokens for enhanced search')
    } else {
      logger.info('Slack API initialized with bot token only (user token not provided)')
    }

    logger.info('Slack API initialized successfully')
  }

  async resolveChannelId(channel: string): Promise<string> {
    try {
      // If it's already a channel ID (starts with C, G, or D), return as is
      if (/^[CGD]/.test(channel)) {
        logger.info(`Channel '${channel}' is already a channel ID`)
        return channel
      }

      logger.info(`Attempting to resolve channel name: '${channel}'`)

      // Try to find the channel by name
      const response = (await this.client.conversations.list({
        types: 'public_channel,private_channel',
        limit: 1000,
      })) as ConversationsListResponse

      if (!response.ok || !response.channels) {
        throw new Error(`Failed to list channels: ${response.error || 'Unknown error'}`)
      }

      logger.info(`Found ${response.channels.length} channels in workspace`)

      // First, try exact name match
      for (const ch of response.channels) {
        if (ch.name === channel) {
          logger.info(
            `Found exact match: channel '${channel}' -> ID '${ch.id}' (private: ${
              ch.is_private || false
            }, archived: ${ch.is_archived || false})`,
          )
          return ch.id!
        }
      }

      // If not found, try case-insensitive match
      for (const ch of response.channels) {
        if (ch.name?.toLowerCase() === channel.toLowerCase()) {
          logger.info(
            `Found case-insensitive match: channel '${channel}' -> ID '${ch.id}' (private: ${
              ch.is_private || false
            }, archived: ${ch.is_archived || false})`,
          )
          return ch.id!
        }
      }

      // If still not found, try partial match
      for (const ch of response.channels) {
        if (
          channel.toLowerCase().includes(ch.name!.toLowerCase()) ||
          ch.name!.toLowerCase().includes(channel.toLowerCase())
        ) {
          logger.info(
            `Found partial match: channel '${channel}' -> ID '${ch.id}' (name: ${
              ch.name
            }, private: ${ch.is_private || false}, archived: ${ch.is_archived || false})`,
          )
          return ch.id!
        }
      }

      // If not found in existing channels, try to join the channel (for public channels only)
      logger.info(`Channel '${channel}' not found in existing channels, attempting to join...`)
      try {
        const joinResponse = await this.client.conversations.join({ channel })
        if (joinResponse.ok && joinResponse.channel) {
          logger.info(
            `Successfully joined channel '${channel}' with ID '${joinResponse.channel.id}'`,
          )
          return joinResponse.channel.id!
        }
      } catch (joinError) {
        logger.warn(`Could not join channel '${channel}': ${joinError}`)
      }

      // If we get here, the channel doesn't exist or we can't access it
      const availableChannels = response.channels.slice(0, 10).map((ch) => ch.name)
      throw new Error(
        `Channel '${channel}' not found. Available channels include: ${availableChannels.join(
          ', ',
        )}`,
      )
    } catch (error) {
      logger.error(`Error resolving channel ID for '${channel}': ${error}`)
      throw error
    }
  }

  async getChannelMessages(
    channel: string,
    limit = 50,
    oldest?: string,
    latest?: string,
  ): Promise<ChannelMessagesResponse> {
    try {
      logger.info(`Attempting to get messages from channel: '${channel}' (limit: ${limit})`)

      // Resolve channel name to ID if needed
      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
        logger.info(`Resolved channel '${channel}' to ID: ${channelId}`)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const params: any = {
        channel: channelId,
        limit: Math.min(limit, 1000),
      }

      if (oldest) {
        params.oldest = oldest
        logger.info(`Filtering messages from timestamp: ${oldest}`)
      }
      if (latest) {
        params.latest = latest
        logger.info(`Filtering messages until timestamp: ${latest}`)
      }

      logger.info(`Calling conversations.history with params: ${JSON.stringify(params)}`)
      const response = (await this.client.conversations.history(
        params,
      )) as ConversationsHistoryResponse

      if (!response.ok || !response.messages) {
        return {
          error: `Failed to get messages from channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      const messages: Array<MessageData> = []
      for (const message of response.messages) {
        // Skip bot messages and system messages
        if (
          message.subtype === 'bot_message' ||
          message.subtype === 'channel_join' ||
          message.subtype === 'channel_leave'
        ) {
          continue
        }

        messages.push({
          text: message.text || '',
          user: message.user,
          timestamp: message.ts!,
          reactions: message.reactions as any,
          thread_ts: message.thread_ts,
          is_thread_parent: !!message.thread_ts,
          permalink: `https://slack.com/app_redirect?channel=${channelId}&message_ts=${message.ts}`,
        })
      }

      logger.info(
        `Successfully retrieved ${messages.length} messages from channel: ${channel} (ID: ${channelId})`,
      )
      return {
        messages,
        channel,
        channel_id: channelId,
        has_more: response.has_more,
      }
    } catch (error) {
      const errorMsg = `Slack API error getting channel messages: ${error}`
      logger.error(errorMsg)
      return { error: errorMsg }
    }
  }

  async getChannelMessagesFromBot(
    channel: string,
    limit = 50,
    oldest?: string,
    latest?: string,
  ): Promise<ChannelMessagesResponse> {
    try {
      logger.info(`Attempting to get bot messages from channel: '${channel}' (limit: ${limit})`)

      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
        logger.info(`Resolved channel '${channel}' to ID: ${channelId}`)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const params: any = {
        channel: channelId,
        limit: Math.min(limit, 1000),
      }

      if (oldest) params.oldest = oldest
      if (latest) params.latest = latest

      const response = (await this.client.conversations.history(
        params,
      )) as ConversationsHistoryResponse

      if (!response.ok || !response.messages) {
        return {
          error: `Failed to get messages from channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      const messages: Array<MessageData> = []
      for (const message of response.messages) {
        // Only include bot messages
        if (message.subtype !== 'bot_message') {
          continue
        }

        messages.push({
          text: message.text || '',
          bot_id: message.bot_id,
          username: message.username,
          attachments: message.attachments,
          blocks: message.blocks,
          files: message.files,
          timestamp: message.ts!,
          reactions: message.reactions as any,
          thread_ts: message.thread_ts,
          is_thread_parent: !!message.thread_ts,
          permalink: `https://slack.com/app_redirect?channel=${channelId}&message_ts=${message.ts}`,
        })
      }

      logger.info(
        `Successfully retrieved ${messages.length} bot messages from channel: ${channel} (ID: ${channelId})`,
      )
      return {
        messages,
        channel,
        channel_id: channelId,
        has_more: response.has_more,
      }
    } catch (error) {
      return { error: `Slack API error getting bot messages: ${error}` }
    }
  }

  async getThreadMessages(
    channel: string,
    threadTs: string,
    limit = 50,
  ): Promise<ThreadMessagesResponse> {
    try {
      const channelId = await this.resolveChannelId(channel)

      const response = (await this.client.conversations.replies({
        channel: channelId,
        ts: threadTs,
        limit: Math.min(limit, 1000),
      })) as ConversationsRepliesResponse

      if (!response.ok || !response.messages) {
        return { error: `Failed to get thread messages: ${response.error || 'Unknown error'}` }
      }

      const messages: Array<MessageData> = response.messages.map((message) => ({
        text: message.text || '',
        user: message.user,
        timestamp: message.ts!,
        reactions: message.reactions as any,
        thread_ts: message.thread_ts,
        is_thread_parent: !!message.thread_ts,
        permalink: `https://slack.com/app_redirect?channel=${channelId}&message_ts=${message.ts}`,
      }))

      logger.info(
        `Retrieved ${messages.length} messages from thread: ${threadTs} in channel: ${channel} (ID: ${channelId})`,
      )
      return {
        messages,
        channel,
        channel_id: channelId,
        thread_ts: threadTs,
        has_more: response.has_more,
      }
    } catch (error) {
      logger.error(`Error getting thread messages: ${error}`)
      return { error: String(error) }
    }
  }

  async listChannels(
    types = 'public_channel,private_channel',
    limit = 50,
    cursor?: string,
  ): Promise<ChannelsListResponse> {
    try {
      const params: any = {
        types,
        limit: Math.min(limit, 200),
      }

      if (cursor) {
        params.cursor = cursor
      }

      const response = (await this.client.conversations.list(params)) as ConversationsListResponse

      if (!response.ok || !response.channels) {
        return { error: `Failed to list channels: ${response.error || 'Unknown error'}` }
      }

      const channels: Array<ChannelData> = response.channels.map((channel) => ({
        id: channel.id!,
        name: channel.name!,
        is_private: channel.is_private || false,
        is_archived: channel.is_archived || false,
        is_member: channel.is_member || false,
        member_count: channel.num_members || 0,
      }))

      const nextCursor = response.response_metadata?.next_cursor || ''
      const hasMore = !!nextCursor

      logger.info(`Retrieved ${channels.length} channels (has_more: ${hasMore})`)
      return {
        channels,
        count: channels.length,
        has_more: hasMore,
        next_cursor: hasMore ? nextCursor : null,
      }
    } catch (error) {
      logger.error(`Error listing channels: ${error}`)
      return { error: String(error) }
    }
  }

  async getUserInfo(userId: string): Promise<UserData | { error: string }> {
    try {
      const response = (await this.client.users.info({ user: userId })) as UsersInfoResponse

      if (!response.ok || !response.user) {
        return { error: `Failed to get user info: ${response.error || 'Unknown error'}` }
      }

      const user = response.user
      const userData: UserData = {
        id: user.id!,
        name: user.name!,
        real_name: user.real_name || '',
        display_name: user.profile?.display_name || '',
        email: user.profile?.email,
        status: user.profile?.status_text,
        is_bot: user.is_bot || false,
        is_deleted: user.deleted || false,
      }

      logger.info(`Retrieved user info for: ${userData.name}`)
      return userData
    } catch (error) {
      logger.error(`Error getting user info: ${error}`)
      return { error: String(error) }
    }
  }

  async listUsers(limit = 50, cursor?: string): Promise<UsersListResponseData> {
    try {
      const params: any = {
        limit: Math.min(limit, 200),
      }

      if (cursor) {
        params.cursor = cursor
      }

      const response = (await this.client.users.list(params)) as UsersListResponse

      if (!response.ok || !response.members) {
        return { error: `Failed to list users: ${response.error || 'Unknown error'}` }
      }

      const users: Array<UserData> = []
      for (const user of response.members) {
        // Skip deleted users and bots (except the main bot)
        if (user.deleted || (user.is_bot && user.id !== 'USLACKBOT')) {
          continue
        }

        users.push({
          id: user.id!,
          name: user.name!,
          real_name: user.real_name || '',
          display_name: user.profile?.display_name || '',
          is_admin: user.is_admin || false,
          is_bot: user.is_bot || false,
          is_deleted: false,
        })
      }

      const nextCursor = response.response_metadata?.next_cursor || ''
      const hasMore = !!nextCursor

      logger.info(`Retrieved ${users.length} users (has_more: ${hasMore})`)
      return {
        users,
        count: users.length,
        has_more: hasMore,
        next_cursor: hasMore ? nextCursor : null,
      }
    } catch (error) {
      logger.error(`Error listing users: ${error}`)
      return { error: String(error) }
    }
  }

  async getWorkspaceInfo(): Promise<WorkspaceData> {
    try {
      const response = (await this.client.team.info()) as TeamInfoResponse

      if (!response.ok || !response.team) {
        return {
          error: `Failed to get workspace info: ${response.error || 'Unknown error'}`,
        } as any
      }

      const team = response.team
      const workspaceData: WorkspaceData = {
        id: team.id!,
        name: team.name!,
        domain: team.domain || '',
        email_domain: team.email_domain || '',
        icon: team.icon || {},
        enterprise_id: team.enterprise_id,
        enterprise_name: team.enterprise_name,
      }

      logger.info(`Retrieved workspace info for: ${workspaceData.name}`)
      return workspaceData
    } catch (error) {
      logger.error(`Error getting workspace info: ${error}`)
      return { error: String(error) } as any
    }
  }

  async getChannelInfo(channel: string): Promise<ChannelInfoData> {
    try {
      const channelId = await this.resolveChannelId(channel)

      const response = (await this.client.conversations.info({
        channel: channelId,
      })) as ConversationsInfoResponse

      if (!response.ok || !response.channel) {
        return { error: `Failed to get channel info: ${response.error || 'Unknown error'}` } as any
      }

      const channelInfo = response.channel
      const channelData: ChannelInfoData = {
        id: channelInfo.id!,
        name: channelInfo.name!,
        is_private: channelInfo.is_private || false,
        is_archived: channelInfo.is_archived || false,
        is_general: channelInfo.is_general || false,
        member_count: channelInfo.num_members || 0,
        topic: channelInfo.topic?.value || '',
        purpose: channelInfo.purpose?.value || '',
        created: channelInfo.created || 0,
        creator: channelInfo.creator || '',
        is_member: channelInfo.is_member || false,
      }

      logger.info(`Retrieved channel info for: #${channelData.name} (ID: ${channelId})`)
      return channelData
    } catch (error) {
      logger.error(`Error getting channel info: ${error}`)
      return { error: String(error) } as any
    }
  }

  async findUserByEmail(email: string): Promise<UserData | { error: string }> {
    try {
      const response = (await this.client.users.lookupByEmail({
        email,
      })) as UsersLookupByEmailResponse

      if (!response.ok || !response.user) {
        return { error: `Failed to find user: ${response.error || 'Unknown error'}` }
      }

      const user = response.user
      const userData: UserData = {
        id: user.id!,
        name: user.name!,
        real_name: user.real_name || '',
        display_name: user.profile?.display_name || '',
        email: user.profile?.email,
        status: user.profile?.status_text,
        is_bot: user.is_bot || false,
        is_deleted: user.deleted || false,
      }

      logger.info(`Found user by email: ${userData.name} (${email})`)
      return userData
    } catch (error) {
      logger.error(`Error finding user by email: ${error}`)
      return { error: String(error) }
    }
  }

  async getUserPresence(userId: string): Promise<PresenceData> {
    try {
      const response = (await this.client.users.getPresence({
        user: userId,
      })) as UsersGetPresenceResponse

      if (!response.ok) {
        return {
          error: `Failed to get user presence: ${response.error || 'Unknown error'}`,
        } as any
      }

      const presenceData: PresenceData = {
        user_id: userId,
        presence: response.presence || 'unknown',
        online: response.online || false,
        auto_away: response.auto_away || false,
        manual_away: response.manual_away || false,
        connection_count: response.connection_count || 0,
        last_activity: response.last_activity || 0,
      }

      logger.info(`Retrieved presence for user: ${userId}`)
      return presenceData
    } catch (error) {
      logger.error(`Error getting user presence: ${error}`)
      return { error: String(error) } as any
    }
  }

  async sendMessage(
    channel: string,
    text: string,
    threadTs?: string,
    unfurlLinks = true,
    unfurlMedia = true,
    username?: string,
    iconUrl?: string,
    iconEmoji?: string,
  ): Promise<MessageSendResponse> {
    try {
      logger.info(`Attempting to send message to channel: '${channel}'`)

      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
        logger.info(`Resolved channel '${channel}' to ID: ${channelId}`)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const messageParams: any = {
        channel: channelId,
        text,
        unfurl_links: unfurlLinks,
        unfurl_media: unfurlMedia,
      }

      if (threadTs) {
        messageParams.thread_ts = threadTs
      }

      if (username) {
        messageParams.username = username
        logger.info(`Using custom username: '${username}'`)
      }

      if (iconUrl) {
        messageParams.icon_url = iconUrl
        logger.info(`Using custom avatar URL: '${iconUrl}'`)
      } else if (iconEmoji) {
        messageParams.icon_emoji = iconEmoji
        logger.info(`Using custom emoji avatar: '${iconEmoji}'`)
      }

      const response = (await this.client.chat.postMessage(
        messageParams,
      )) as ChatPostMessageResponse

      if (!response.ok) {
        return {
          error: `Failed to send message to channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      logger.info(`Successfully sent message to channel '${channel}' (ID: ${channelId})`)
      return {
        success: true,
        channel,
        channel_id: channelId,
        message: {
          text,
          timestamp: response.ts!,
          permalink: '',
        },
      }
    } catch (error) {
      logger.error(`Error sending message: ${error}`)
      return { error: String(error) }
    }
  }

  async sendThreadReply(
    channel: string,
    threadTs: string,
    text: string,
    unfurlLinks = true,
    unfurlMedia = true,
    username?: string,
    iconUrl?: string,
    iconEmoji?: string,
  ): Promise<MessageSendResponse> {
    try {
      logger.info(`Attempting to send thread reply to channel: '${channel}', thread: ${threadTs}`)

      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
        logger.info(`Resolved channel '${channel}' to ID: ${channelId}`)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const messageParams: any = {
        channel: channelId,
        text,
        thread_ts: threadTs,
        unfurl_links: unfurlLinks,
        unfurl_media: unfurlMedia,
      }

      if (username) {
        messageParams.username = username
      }

      if (iconUrl) {
        messageParams.icon_url = iconUrl
      } else if (iconEmoji) {
        messageParams.icon_emoji = iconEmoji
      }

      const response = (await this.client.chat.postMessage(
        messageParams,
      )) as ChatPostMessageResponse

      if (!response.ok) {
        return {
          error: `Failed to send thread reply to channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      logger.info(`Successfully sent thread reply to channel '${channel}' (ID: ${channelId})`)
      return {
        success: true,
        channel,
        channel_id: channelId,
        thread_ts: threadTs,
        message: {
          text,
          timestamp: response.ts!,
          permalink: '',
        },
      }
    } catch (error) {
      logger.error(`Error sending thread reply: ${error}`)
      return { error: String(error) }
    }
  }

  async sendDirectMessage(
    userId: string,
    text: string,
    unfurlLinks = true,
    unfurlMedia = true,
    username?: string,
    iconUrl?: string,
    iconEmoji?: string,
  ): Promise<MessageSendResponse> {
    try {
      logger.info(`Attempting to send direct message to user: ${userId}`)

      const dmResponse = await this.client.conversations.open({ users: userId })

      if (!dmResponse.ok || !dmResponse.channel) {
        return {
          error: `Failed to open DM channel with user '${userId}': ${
            dmResponse.error || 'Unknown error'
          }`,
        }
      }

      const channelId = dmResponse.channel.id!
      logger.info(`Opened DM channel with user '${userId}': ${channelId}`)

      const messageParams: any = {
        channel: channelId,
        text,
        unfurl_links: unfurlLinks,
        unfurl_media: unfurlMedia,
      }

      if (username) messageParams.username = username
      if (iconUrl) messageParams.icon_url = iconUrl
      else if (iconEmoji) messageParams.icon_emoji = iconEmoji

      const msgResponse = (await this.client.chat.postMessage(
        messageParams,
      )) as ChatPostMessageResponse

      if (!msgResponse.ok) {
        return {
          error: `Failed to send DM to user '${userId}': ${msgResponse.error || 'Unknown error'}`,
        }
      }

      logger.info(`Successfully sent DM to user '${userId}'`)
      return {
        success: true,
        user_id: userId,
        channel_id: channelId,
        message: {
          text,
          timestamp: msgResponse.ts!,
          permalink: '',
        },
      }
    } catch (error) {
      logger.error(`Error sending direct message: ${error}`)
      return { error: String(error) }
    }
  }

  async updateMessage(channel: string, ts: string, text: string): Promise<MessageSendResponse> {
    try {
      logger.info(`Attempting to update message in channel: '${channel}', timestamp: ${ts}`)

      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const response = (await this.client.chat.update({
        channel: channelId,
        ts,
        text,
      })) as ChatUpdateResponse

      if (!response.ok) {
        return {
          error: `Failed to update message in channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      logger.info(`Successfully updated message in channel '${channel}' (ID: ${channelId})`)
      return {
        success: true,
        channel,
        channel_id: channelId,
        message: {
          text,
          timestamp: response.ts!,
          permalink: '',
        },
      }
    } catch (error) {
      logger.error(`Error updating message: ${error}`)
      return { error: String(error) }
    }
  }

  async deleteMessage(channel: string, ts: string): Promise<MessageSendResponse> {
    try {
      logger.info(`Attempting to delete message in channel: '${channel}', timestamp: ${ts}`)

      let channelId: string
      try {
        channelId = await this.resolveChannelId(channel)
      } catch (e) {
        return { error: `Channel resolution failed: ${e}` }
      }

      const response = (await this.client.chat.delete({
        channel: channelId,
        ts,
      })) as ChatDeleteResponse

      if (!response.ok) {
        return {
          error: `Failed to delete message in channel '${channel}' (ID: ${channelId}): ${
            response.error || 'Unknown error'
          }`,
        }
      }

      logger.info(`Successfully deleted message in channel '${channel}' (ID: ${channelId})`)
      return {
        success: true,
        channel,
        channel_id: channelId,
        deleted_timestamp: ts,
      }
    } catch (error) {
      logger.error(`Error deleting message: ${error}`)
      return { error: String(error) }
    }
  }

  async searchMessages(
    query: string,
    channel?: string,
    user?: string,
    sort = 'score',
    sortDir = 'desc',
    count = 20,
    page = 1,
  ): Promise<SearchResult> {
    try {
      logger.info(`Searching messages with query: '${query}'`)

      if (!this.userClient) {
        return {
          error:
            "SLACK_USER_TOKEN is required for search functionality. Please configure a user token with 'search:read' scope.",
        }
      }

      logger.info('Using enhanced search with user token')
      return this.enhancedSearchMessages(query, channel, user, sort, sortDir, count, page)
    } catch (error) {
      logger.error(`Unexpected error searching messages: ${error}`)
      return { error: `Unexpected error: ${error}` }
    }
  }

  private async enhancedSearchMessages(
    query: string,
    channel?: string,
    user?: string,
    sort = 'score',
    sortDir = 'desc',
    count = 20,
    page = 1,
  ): Promise<SearchResult> {
    try {
      const searchParams: any = {
        query,
        sort: sort as 'score' | 'timestamp',
        sort_dir: sortDir as 'asc' | 'desc',
        count: Math.min(count, 100),
        page,
      }

      if (channel) {
        try {
          const channelId = await this.resolveChannelId(channel)
          searchParams.query = `in:${channelId} ${query}`
          logger.info(`Filtering search to channel: '${channel}' (ID: ${channelId})`)
        } catch (e) {
          return { error: `Channel resolution failed: ${e}` }
        }
      }

      if (user) {
        searchParams.query = `${searchParams.query} from:${user}`
        logger.info(`Filtering search to user: '${user}'`)
      }

      const response = (await this.userClient!.search.messages(
        searchParams,
      )) as SearchMessagesResponse

      if (!response.ok) {
        return { error: `Enhanced search failed: ${response.error || 'Unknown error'}` }
      }

      const messages = response.messages?.matches || []
      const totalResults = response.messages?.total || 0

      const formattedMessages = messages.map((msg: any) => ({
        text: msg.text || '',
        user: msg.user || '',
        username: msg.username || '',
        timestamp: msg.ts || '',
        channel: msg.channel?.id || '',
        channel_name: msg.channel?.name || '',
        permalink: msg.permalink || '',
        score: msg.score || 0,
        type: msg.type || 'message',
      }))

      logger.info(
        `Enhanced search found ${formattedMessages.length} messages out of ${totalResults} total results`,
      )

      return {
        success: true,
        query,
        total_results: totalResults,
        messages: formattedMessages,
        page,
        count: formattedMessages.length,
        has_more: formattedMessages.length === count && page * count < totalResults,
        search_method: 'enhanced_user_token',
        note: "Enhanced search using Slack's native search API with user token",
      }
    } catch (error) {
      logger.error(`Error in enhanced search: ${error}`)
      return { error: String(error) }
    }
  }

  async searchPublicMessages(
    query: string,
    channel?: string,
    user?: string,
    sort = 'score',
    sortDir = 'desc',
    count = 20,
    page = 1,
  ): Promise<SearchResult> {
    try {
      logger.info(`Searching public messages with query: '${query}'`)

      if (!this.userClient) {
        return {
          error:
            "SLACK_USER_TOKEN is required for public search functionality. Please configure a user token with 'search:read.public' scope.",
        }
      }

      let searchQuery = `in:public ${query}`

      if (channel) {
        try {
          const channelId = await this.resolveChannelId(channel)
          const channelInfo = (await this.client.conversations.info({
            channel: channelId,
          })) as ConversationsInfoResponse
          if (!channelInfo.ok || channelInfo.channel?.is_private) {
            return {
              error: `Channel '${channel}' is private. Public search only works with public channels.`,
            }
          }
          searchQuery = `in:${channelId} ${query}`
          logger.info(`Filtering search to public channel: '${channel}' (ID: ${channelId})`)
        } catch (e) {
          return { error: `Channel resolution failed: ${e}` }
        }
      }

      if (user) {
        searchQuery = `${searchQuery} from:${user}`
        logger.info(`Filtering search to user: '${user}'`)
      }

      const response = (await this.userClient.search.messages({
        query: searchQuery,
        sort: sort as 'score' | 'timestamp',
        sort_dir: sortDir as 'asc' | 'desc',
        count: Math.min(count, 100),
        page,
      })) as SearchMessagesResponse

      if (!response.ok) {
        return { error: `Public search failed: ${response.error || 'Unknown error'}` }
      }

      const messages = response.messages?.matches || []
      const totalResults = response.messages?.total || 0

      const formattedMessages = messages.map((msg: any) => ({
        text: msg.text || '',
        user: msg.user || '',
        username: msg.username || '',
        timestamp: msg.ts || '',
        channel: msg.channel?.id || '',
        channel_name: msg.channel?.name || '',
        permalink: msg.permalink || '',
        score: msg.score || 0,
        type: msg.type || 'message',
      }))

      logger.info(
        `Public search found ${formattedMessages.length} messages out of ${totalResults} total results`,
      )

      return {
        success: true,
        query,
        total_results: totalResults,
        messages: formattedMessages,
        page,
        count: formattedMessages.length,
        has_more: formattedMessages.length === count && page * count < totalResults,
        search_method: 'public_channels_only',
        note: 'Search limited to public channels using search:read.public scope',
      }
    } catch (error) {
      logger.error(`Error in public search: ${error}`)
      return { error: String(error) }
    }
  }
}
