/** 登入與註冊共用同一身分判定。替代入口僅能佐證主綁定，不能單獨取得帳戶。 */
export function resolveLineBinding(primaryUid: unknown, alternate?: { uid: unknown }) {
  if (alternate && alternate.uid !== primaryUid) return { state: 'conflict' } as const
  if (typeof primaryUid === 'string') return { state: 'registered', uid: primaryUid } as const
  return { state: 'unregistered' } as const
}

export function ownsLineBinding(
  uid: string,
  bindingUid: unknown,
  resolved: ReturnType<typeof resolveLineBinding>,
) {
  return bindingUid === uid && resolved.state === 'registered' && resolved.uid === uid
}
