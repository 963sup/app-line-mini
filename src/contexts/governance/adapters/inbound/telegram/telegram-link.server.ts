type Command =
  | { kind: 'present'; chat: string; code: string }
  | { kind: 'stop'; chat: string; observed: number }
export function privateLinkHandler(
  change: (command: Command) => Promise<{ kind: string; secret?: string } | undefined>,
  send: (chat: number, text: string) => Promise<unknown>,
) {
  return async ({ chatId, text, observed }: { chatId: number; text: string; observed: number }) => {
    const chat = String(chatId)
    const code = /^\/link ([A-Za-z0-9_-]{24})$/.exec(text)?.[1]
    if (text === '/help')
      return send(
        chatId,
        '請在本人 LINE 私聊輸入「綁定 Telegram」，再貼上取得的 /link 指令。切勿使用別人的代碼。/stop 可解除綁定。',
      )
    const result = code
      ? await change({ kind: 'present', chat, code })
      : text === '/stop'
        ? await change({ kind: 'stop', chat, observed })
        : undefined
    return send(
      chatId,
      result?.kind === 'pending' && result.secret
        ? '請在原本的 LINE 私聊貼上以下指令完成綁定，切勿轉傳。\n確認 Telegram ' + result.secret
        : result?.kind === 'closed'
          ? '已解除綁定，停止 Telegram 通知。'
          : '無法處理，請從本人 LINE 私聊重新開始。',
    )
  }
}
