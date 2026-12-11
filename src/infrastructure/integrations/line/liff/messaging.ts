import type { Liff } from '@line/liff'

export async function sendToChat(
  liff: Pick<Liff, 'isInClient' | 'getContext' | 'isLoggedIn' | 'permission' | 'sendMessages'>,
  messages: Parameters<Liff['sendMessages']>[0],
) {
  const chat = liff.getContext()?.type
  if (
    !liff.isInClient() ||
    !liff.isLoggedIn() ||
    !chat ||
    !['utou', 'group', 'room'].includes(chat)
  )
    return 'unavailable'
  if ((await liff.permission.query('chat_message.write')).state !== 'granted') return 'unavailable'
  try {
    await liff.sendMessages(messages)
    return 'sent'
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && String(error.code) === '403')
      return 'unavailable'
    throw error
  }
}
