export type ServerKey =
  | 'CRON_SECRET'
  | 'CWA_API_KEY'
  | 'FIREBASE_AUTH_EMULATOR_HOST'
  | 'FIREBASE_PROJECT_ID'
  | 'FIREBASE_STORAGE_BUCKET'
  | 'FIREBASE_STORAGE_EMULATOR_HOST'
  | 'FIRESTORE_EMULATOR_HOST'
  | 'GCP_SERVICE_ACCOUNT_EMAIL'
  | 'GCP_WORKLOAD_IDENTITY_PROVIDER'
  | 'GOOGLE_MAPS_API_KEY'
  | 'LINE_CHANNEL_ACCESS_TOKEN'
  | 'LINE_CHANNEL_SECRET'
  | 'LINE_DEV_BOT_USER_ID'
  | 'LINE_DEV_REVIEW_OWNER'
  | 'LINE_DEV_REVIEWER'
  | 'LINE_LOGIN_CHANNEL_ACCESS_TOKEN'
  | 'LINE_MOCK_PLATFORM_URL'
  | 'NODE_ENV'
  | 'OPENAI_API_KEY'
  | 'OPENAI_VISION_MODEL'
  | 'TELEGRAM_BOT_TOKEN'
  | 'TELEGRAM_WEBHOOK_SECRET'
  | 'VERCEL'
  | 'VERCEL_ENV'

/** Read on demand so optional integrations and emulator configuration stay independent. */
export function serverEnv(key: ServerKey): string | undefined {
  return process.env[key]
}

export function requiredProviderKey(name: ServerKey) {
  const value = serverEnv(name)?.trim()
  if (!value) throw new Error('服務未設定')
  return value
}
