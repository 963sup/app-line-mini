const keyword = '指令'

export function privateCommandHelp() {
  return {
    inlineReply: true,
    conversations: ['user'],
    text: keyword,
    publicReply: [
      '個人指令｜直接輸入以下文字',
      '帳戶與通知\n註冊｜取消註冊時輸入「取消」\n通知設定（含 Telegram 綁定）',
      '選擇群組\n先輸入「我的群組」，再依編號輸入「選擇群組 1」。清單有效 10 分鐘。',
      '搜尋範例\n搜尋 會議\n跨群搜尋 1,2 會議',
      '目前群組的私人筆記\n記一下 下週開會\n我的筆記\n更新筆記 週五開會\n刪除筆記（依提示確認）',
    ].join('\n\n'),
  } as const
}

export function groupCommandHelp(text: string, addressed = false) {
  if (!addressed || text !== keyword) return
  return [
    '群組指令｜請先在 LINE 標註機器人，再輸入以下文字',
    '出勤\n簽到｜簽退\n有多個儲存庫時，請在指令後加上空格和儲存庫 ID。',
    '摘要與問答\n群組摘要\n問答：上次會議的決議是什麼？\n也可以直接提問。摘要與回答會以私訊提供。',
    '群組識別\n查詢群組 ID',
  ].join('\n\n')
}
