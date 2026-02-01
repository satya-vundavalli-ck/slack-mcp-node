export interface MessageData {
  text: string
  user?: string
  bot_id?: string
  username?: string
  timestamp: string
  reactions?: Array<{ name: string; count: number; users: Array<string> }>
  thread_ts?: string
  is_thread_parent: boolean
  permalink: string
  attachments?: Array<any>
  blocks?: Array<any>
  files?: Array<any>
}

export interface ChannelMessagesResponse {
  messages?: Array<MessageData>
  channel?: string
  channel_id?: string
  has_more?: boolean
  latest?: string
  oldest?: string
  error?: string
}

export interface ThreadMessagesResponse {
  messages?: Array<MessageData>
  channel?: string
  channel_id?: string
  thread_ts?: string
  has_more?: boolean
  error?: string
}

export interface ChannelData {
  id: string
  name: string
  is_private: boolean
  is_archived: boolean
  is_member: boolean
  member_count: number
}

export interface ChannelsListResponse {
  channels?: Array<ChannelData>
  count?: number
  has_more?: boolean
  next_cursor?: string | null
  error?: string
}

export interface UserData {
  id: string
  name: string
  real_name: string
  display_name: string
  email?: string
  status?: string
  is_bot: boolean
  is_deleted: boolean
  is_admin?: boolean
}

export interface UsersListResponseData {
  users?: Array<UserData>
  count?: number
  has_more?: boolean
  next_cursor?: string | null
  error?: string
}

export interface WorkspaceData {
  id: string
  name: string
  domain: string
  email_domain: string
  icon: any
  enterprise_id?: string
  enterprise_name?: string
  error?: string
}

export interface ChannelInfoData {
  id: string
  name: string
  is_private: boolean
  is_archived: boolean
  is_general: boolean
  member_count: number
  topic: string
  purpose: string
  created: number
  creator: string
  is_member: boolean
  error?: string
}

export interface PresenceData {
  user_id: string
  presence: string
  online: boolean
  auto_away: boolean
  manual_away: boolean
  connection_count: number
  last_activity: number
  error?: string
}

export interface MessageSendResponse {
  success?: boolean
  channel?: string
  channel_id?: string
  user_id?: string
  thread_ts?: string
  message?: {
    text: string
    timestamp: string
    permalink: string
  }
  deleted_timestamp?: string
  error?: string
}

export interface SearchResult {
  success?: boolean
  query?: string
  total_results?: number
  messages?: Array<{
    text: string
    user: string
    username: string
    timestamp: string
    channel: string
    channel_name: string
    permalink: string
    score: number
    type: string
  }>
  page?: number
  count?: number
  has_more?: boolean
  search_method?: string
  note?: string
  error?: string
}
