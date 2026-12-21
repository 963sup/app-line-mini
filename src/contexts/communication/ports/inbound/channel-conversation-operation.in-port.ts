/** The settings panel needs counts and configuration, never message bodies. */
export type AssistantSettings = { status: 'ok'; destination: string; configured: boolean } & (
  | { state: 'inactive' | 'expired'; self?: string }
  | {
      state: 'active'
      paused?: boolean
      policyId: string
      expiresAt: number
      owner: boolean
      authors: number
      timeZone?: string
      media: boolean
      metadata: boolean
      mediaAnswers: boolean
      collected: number
      texts: number
      covered: number
      pending: number
      blocked: number
    }
)
