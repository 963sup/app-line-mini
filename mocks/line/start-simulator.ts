import { guestMode } from './guest-mode.ts'
import '../firebase/require-emulators.ts'
import { mockChannelSecret } from '../config/mock-values.ts'
import { botToken } from '../fixtures/line-api-fixtures.ts'
import { lineSimulatorOrigin } from '../../src/infrastructure/integrations/line/config/api-origin.server.ts'
import { startPlatform } from './simulator/line-api-simulator.ts'

if (process.env.NODE_ENV === 'production' || process.env.VERCEL === '1')
  throw new Error('LINE simulator requires a local test process')

if (!guestMode(process.env.VITE_MOCK_WORKSPACE))
  process.env.LINE_MOCK_PLATFORM_URL = lineSimulatorOrigin() ?? (await startPlatform()).baseURL

process.env.LINE_CHANNEL_SECRET = mockChannelSecret
process.env.LINE_CHANNEL_ACCESS_TOKEN = botToken
