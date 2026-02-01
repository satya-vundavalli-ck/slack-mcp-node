/* eslint-disable no-console */

/**
 * Logger utility for structured logging
 */
export const logger = {
  info: (message: string) => {
    console.error(`[INFO] ${message}`)
  },

  error: (message: string) => {
    console.error(`[ERROR] ${message}`)
  },

  warn: (message: string) => {
    console.error(`[WARN] ${message}`)
  },

  debug: (message: string) => {
    console.error(`[DEBUG] ${message}`)
  },
}
