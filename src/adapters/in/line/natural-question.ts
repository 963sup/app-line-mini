/** Only use text left after removing a verified self mention. Reserve command prefixes. */
export function naturalQuestion(text: string, addressed: boolean) {
  if (
    !addressed ||
    !text ||
    text.length > 300 ||
    /^(?:問答[：:]|群組摘要|查詢群組 ID|簽到|簽退)/u.test(text)
  )
    return
  return text
}
