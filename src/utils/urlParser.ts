import { URL } from 'url'

import { logger } from './logger.js'

/**
 * Parse a Slack URL to extract channel ID and timestamp
 */
export function parseSlackUrl(slackUrl: string): {
  channel_id: string
  timestamp: string
  error?: string
} {
  try {
    logger.info(`Parsing Slack URL: ${slackUrl}`)

    const parsedUrl = new URL(slackUrl)
    const pathParts = parsedUrl.pathname.split('/').filter((p) => p)

    if (pathParts.length >= 3 && pathParts[0] === 'archives') {
      const channelId = pathParts[1]
      let timestamp = pathParts[2]

      // Remove the 'p' prefix if present
      if (timestamp.startsWith('p')) {
        timestamp = timestamp.substring(1)
      }

      // Convert timestamp format (e.g., 1756310764725039 -> 1756310764.725039)
      if (timestamp.length > 10 && !timestamp.includes('.')) {
        timestamp = timestamp.substring(0, 10) + '.' + timestamp.substring(10)
      }

      // Validate channel ID format
      if (!/^[CGD]/.test(channelId)) {
        return {
          channel_id: '',
          timestamp: '',
          error: `Invalid channel ID format: ${channelId}`,
        }
      }

      logger.info(`Successfully parsed Slack URL: channel=${channelId}, timestamp=${timestamp}`)
      return { channel_id: channelId, timestamp }
    } else {
      return {
        channel_id: '',
        timestamp: '',
        error: 'Invalid Slack URL format. Expected format: /archives/CHANNEL_ID/TIMESTAMP',
      }
    }
  } catch (error) {
    const errorMsg = `Error parsing Slack URL: ${error}`
    logger.error(errorMsg)
    return { channel_id: '', timestamp: '', error: errorMsg }
  }
}
