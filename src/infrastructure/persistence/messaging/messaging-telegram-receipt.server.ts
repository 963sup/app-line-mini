import { adminFirestore } from '../../integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

/** Reserve one delivery attempt per bot and update across instances. Configure TTL on expiresAt. */
export async function claimTelegramUpdate(botId: string, updateId: number) {
  if (!/^[1-9]\d*$/.test(botId) || !Number.isSafeInteger(updateId) || updateId < 0) {
    throw new Error('Invalid Telegram receipt key')
  }
  const receipt = adminFirestore()
    .collection('telegramUpdateReceipts')
    .doc(botId + '-' + updateId)
  try {
    await receipt.create({ expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) })
    return true
  } catch (error) {
    // gRPC ALREADY_EXISTS is the only confirmed duplicate.
    if (error instanceof Error && 'code' in error && error.code === 6) return false
    throw error
  }
}
