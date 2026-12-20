import {
  requiredProviderKey,
  serverEnv,
} from '../../../../environments/environment-server.server.ts'

export const configured = () => Boolean(serverEnv('OPENAI_API_KEY')?.trim())
export const visionModel = () => serverEnv('OPENAI_VISION_MODEL')?.trim() || 'gpt-4.1-mini'
export const apiKey = () => requiredProviderKey('OPENAI_API_KEY')
