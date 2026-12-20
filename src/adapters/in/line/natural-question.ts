/** Only use text left after removing a verified self mention. Reserve command prefixes. */
export function naturalQuestion(text: string, addressed: boolean) {
  if (
    !addressed ||
    !text ||
    text.length > 300 ||
    /^(?:問答[：:]|群組摘要|查詢群組\s*ID|綁定專案|綁定儲存庫|建立儲存庫|簽到|簽退|休息|移動|取消移動|開始記錄|停止記錄|開啟本人通知|關閉本人通知)/u.test(
      text,
    )
  )
    return
  return text
}
