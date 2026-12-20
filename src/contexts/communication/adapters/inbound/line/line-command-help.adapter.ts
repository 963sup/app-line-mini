import type { GroupAction } from '../../../application/channel-resolve-group-actions.query.ts'

export type { GroupAction } from '../../../application/channel-resolve-group-actions.query.ts'
export const groupLookupCommand = '查詢群組 ID'
export const workCommands = new Map<string, GroupAction>([
  ['查詢綁定', 'bindings'],
  ['解除綁定', 'unbind'],
  ['查詢進度', 'progress'],
  ['填報進度', 'report'],
  ['交付', 'deliver'],
  ['質檢', 'check'],
  ['驗收', 'accept'],
] as const)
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

export function groupCommandHelp(
  text: string,
  addressed: boolean | undefined,
  grants: ReadonlySet<GroupAction>,
) {
  if (!addressed || text !== keyword || !grants.size) return
  const work = [...workCommands].filter(([, action]) => grants.has(action)).map(([label]) => label)
  return [
    '群組指令｜請先在 LINE 標註機器人',
    '綁定',
    work.join('｜'),
    grants.has('attendance') &&
      '簽到｜簽退｜休息｜移動｜取消移動｜出勤｜請假\n本人出勤紀錄與定位操作請開啟 MINI App。多個儲存庫請在打卡指令後加空格及儲存庫 ID。',
    grants.has('recording') && '開始記錄｜停止記錄',
    grants.has('summary') && '群組摘要（私訊）',
    grants.has('question') && '問答：上次會議的決議是什麼？（私訊）',
  ]
    .filter(Boolean)
    .join('\n\n')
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
