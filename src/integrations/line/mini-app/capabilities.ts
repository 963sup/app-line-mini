import type { Liff } from '@line/liff'

type Picker = Pick<Liff, 'isApiAvailable' | 'shareTargetPicker'>

// Call during a user gesture. LINE may close the picker without confirming an outcome.
export async function shareMessages(liff: Picker, messages: Parameters<Liff['shareTargetPicker']>[0]) {
  if (!liff.isApiAvailable('shareTargetPicker')) return 'unavailable'
  const result = await liff.shareTargetPicker(messages)
  return result?.status === 'success' ? 'sent' : 'unconfirmed'
}

export function shareText(liff: Picker, text: string) {
  return shareMessages(liff, [{ type: 'text', text }])
}

export async function sendToChat(liff: Pick<Liff, 'isInClient' | 'getContext' | 'isLoggedIn' | 'permission' | 'sendMessages'>,
  messages: Parameters<Liff['sendMessages']>[0]) {
  const chat = liff.getContext()?.type
  if (!liff.isInClient() || !liff.isLoggedIn() || !chat || !['utou', 'group', 'room'].includes(chat)) return 'unavailable'
  if ((await liff.permission.query('chat_message.write')).state !== 'granted') return 'unavailable'
  try {
    await liff.sendMessages(messages)
    return 'sent'
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && String(error.code) === '403') return 'unavailable'
    throw error
  }
}
