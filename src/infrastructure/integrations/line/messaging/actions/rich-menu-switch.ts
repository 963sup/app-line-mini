export function isValidMenuAlias(alias: unknown): alias is string {
  return typeof alias === 'string' && /^[a-z0-9_-]{1,32}$/.test(alias)
}

/** 保留動作的字面型別，由組合選單的呼叫端核對 LINE Action 契約。 */
export function richMenuSwitch(label: string, alias: string, data: string) {
  return { type: 'richmenuswitch' as const, label, richMenuAliasId: alias, data }
}
