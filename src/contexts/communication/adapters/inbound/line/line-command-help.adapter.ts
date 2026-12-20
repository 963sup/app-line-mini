export const groupLookupCommand = '查詢群組 ID'
export const workCommands = new Map([
  ['查詢綁定', 'bindings'],
  ['解除綁定', 'unbind'],
  ['查詢進度', 'progress'],
  ['填報進度', 'report'],
  ['交付', 'deliver'],
  ['質檢', 'check'],
  ['驗收', 'accept'],
])
const keyword = '指令'

export function privateCommandHelp() {
  return {
    inlineReply: true,
    conversations: ['user'],
    text: keyword,
    publicReply: [
      '個人指令｜直接輸入以下文字',
      '帳戶與通知\n註冊｜取消註冊時輸入「取消」\n通知設定（含 Telegram 綁定）',
      '資源管理（開啟 MINI App）\n' + Object.keys(management).join('｜'),
      '出勤（開啟 MINI App）\n簽到｜簽退｜休息｜移動｜取消移動｜請假｜補卡\n出勤：查看本人出勤紀錄',
      '選擇群組\n先輸入「我的群組」，再依編號輸入「選擇群組 1」。清單有效 10 分鐘。選取後輸入「' +
        groupLookupCommand +
        '」。',
      '搜尋範例\n搜尋 會議\n跨群搜尋 1,2 會議',
      '目前群組的私人筆記\n記一下 下週開會\n我的筆記\n更新筆記 週五開會\n刪除筆記（依提示確認）',
    ].join('\n\n'),
  } as const
}

export function groupCommandHelp(text: string, addressed = false) {
  if (!addressed || text !== keyword) return
  return [
    '群組指令｜請先在 LINE 標註機器人，再輸入以下文字',
    '群組記錄（管理員）\n開始記錄｜停止記錄\n僅收集有效政策授權的成員訊息，暫停期間不回補。',
    '本人打卡通知\n開啟本人通知｜關閉本人通知',
    '出勤\n簽到、簽退須在 MINI App 定位。移動請選擇目的地，定位簽退後出發，到達再定位簽到。輸入「取消移動」可在 MINI App 確認取消，原簽退保留。休息再次輸入即結束。\n有多個儲存庫時，請在指令後加上空格和儲存庫 ID。',
    '出勤紀錄\n輸入「出勤」在 MINI App 查看本人出勤紀錄。',
    '請假\n輸入「請假」取得 MINI App 申請連結，請在表單內填寫原因。',
    '摘要與問答\n群組摘要\n問答：上次會議的決議是什麼？\n也可以直接提問。摘要與回答會以私訊提供。',
    [...workCommands.keys()].join('｜'),
    '群組與資源\n' + groupLookupCommand + '｜綁定專案｜綁定儲存庫｜建立儲存庫',
  ].join('\n\n')
}

const management = {
  綁定專案: 'bind-project',
  建立組織: 'new-organization',
  建立企業: 'new-enterprise',
  查詢組織: 'organizations',
  查詢企業: 'enterprises',
  建立組織團隊: 'organization-team',
  建立企業團隊: 'enterprise-team',
  建立儲存庫: 'new-repository',
  查詢儲存庫: 'repositories',
} as const

export function managementEntries(base: string) {
  return Object.entries(management).map(
    ([text, action]) =>
      ({
        inlineReply: true,
        conversations: ['user'],
        text,
        publicReply:
          '開啟 MINI App ' +
          text +
          (text === '建立企業' ? '，請先選擇符合資格的組織' : '') +
          '\n' +
          base +
          '/home?line=' +
          action,
      }) as const,
  )
}
