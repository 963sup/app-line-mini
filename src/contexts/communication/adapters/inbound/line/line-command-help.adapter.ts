import type { GroupAction } from '../../../contracts/channel-public.api.ts'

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

type Participation =
  | 'check-in'
  | 'check-out'
  | 'break'
  | 'movement'
  | 'cancel-movement'
  | 'leave'
  | 'correction'
  | 'history'
  | 'review'

function navigation(text: string, url: string, hint = '開啟 MINI App ' + text) {
  return { text, reply: hint + '\n' + url }
}

export function managementEntries(base: string) {
  const open = (text: string, action: string, hint?: string) =>
    navigation(text, base + '/home?line=' + action, hint)
  return {
    bind: open('綁定專案', 'bind-project'),
    organization: open('建立組織', 'new-organization'),
    enterprise: open(
      '建立企業',
      'new-enterprise',
      '開啟 MINI App 建立企業，請先選擇符合資格的組織',
    ),
    organizations: open('查詢組織', 'organizations'),
    enterprises: open('查詢企業', 'enterprises'),
    organizationTeam: open('建立組織團隊', 'organization-team'),
    enterpriseTeam: open('建立企業團隊', 'enterprise-team'),
    repository: open('建立儲存庫', 'new-repository'),
    repositories: open('查詢儲存庫', 'repositories'),
  }
}

// A bare command belongs to a signed personal, registration or notification handler.
// It must never acquire a second inline reply from the menu.
type Intent = string | { text: string; reply: string } | Menu
type Menu = { text: string; hint: string; children: ReadonlyArray<Intent> }

function privateIntentRegistry(
  base: string,
  participationPath: (action: Participation) => string,
): Menu {
  const manage = managementEntries(base)
  const attendance = (text: string, action: Participation) =>
    navigation(text, base + participationPath(action))
  const history = attendance('我的出勤', 'history')
  const profile = navigation('個人資料', base + '/profile')
  return {
    text: keyword,
    hint: '選擇功能，或直接輸入按鈕文字。開啟 MINI App 後仍須確認資格與操作。',
    children: [
      '註冊',
      {
        text: '我的',
        hint: '先用「我的群組」選取群組，再查看私人筆記。',
        children: [
          '我的群組',
          '我的筆記',
          history,
          navigation('我的待辦', base + '/tasks'),
          attendance('我的審批', 'review'),
          profile,
        ],
      },
      {
        text: '建立',
        hint: '選擇資源，在 MINI App 中選擇所屬帳戶並確認。',
        children: [
          manage.organization,
          manage.enterprise,
          {
            text: '建立團隊',
            hint: '選擇團隊所屬的帳戶類型。',
            children: [manage.organizationTeam, manage.enterpriseTeam],
          },
          manage.repository,
        ],
      },
      {
        text: '查詢',
        hint: '查詢群組 ID 前，先輸入「我的群組」並依編號選取。',
        children: [
          manage.organizations,
          manage.enterprises,
          manage.repositories,
          navigation('查詢專案', base + '/browse/projects'),
          groupLookupCommand,
          {
            text: '搜尋',
            reply:
              '輸入「我的群組」，再依編號輸入「選擇群組 1」。清單有效 10 分鐘。\n搜尋 會議\n跨群搜尋 1,2 會議',
          },
        ],
      },
      {
        text: '出勤',
        hint: '開啟 MINI App 核對狀態。點選不會打卡或切換休息。',
        children: [
          attendance('簽到', 'check-in'),
          attendance('簽退', 'check-out'),
          attendance('休息', 'break'),
          attendance('移動', 'movement'),
          attendance('取消移動', 'cancel-movement'),
          attendance('請假', 'leave'),
          attendance('補卡', 'correction'),
          history,
        ],
      },
      {
        text: '綁定',
        hint: '群組綁定須從目標群組取得證明。',
        children: [
          {
            text: '綁定群組',
            reply:
              '將機器人加入目標群組，在訊息開頭用 LINE 原生標註機器人一次，後面只輸入「綁定」。用同一帳號在 10 分鐘內開啟連結並確認。',
          },
          manage.bind,
          '綁定 Telegram',
        ],
      },
      {
        text: '設定',
        hint: '管理個人資料與本人打卡通知。',
        children: [
          profile,
          {
            text: '通知設定',
            hint: '本人打卡通知只送到一個私聊。綁定 Telegram 後，仍須選擇接收方式。',
            children: [
              '開啟本人通知',
              '綁定 Telegram',
              '改用 Telegram 本人通知',
              '關閉本人通知',
              '解除 Telegram',
            ],
          },
        ],
      },
    ],
  }
}

function menuReply(menu: Menu, parent?: string) {
  const targets = menu.children.map((child) => (typeof child === 'string' ? child : child.text))
  if (parent) targets.push(parent)
  return {
    type: 'flex' as const,
    altText: menu.text + '｜' + targets.join('、'),
    contents: {
      type: 'bubble' as const,
      body: {
        type: 'box' as const,
        layout: 'vertical' as const,
        spacing: 'sm' as const,
        contents: [
          { type: 'text' as const, text: menu.text, weight: 'bold' as const, size: 'lg' as const },
          { type: 'text' as const, text: menu.hint, wrap: true, size: 'sm' as const },
          ...targets.map((text) => ({
            type: 'button' as const,
            height: 'sm' as const,
            action: {
              type: 'message' as const,
              label: text === parent ? '返回' + text : text,
              text,
            },
          })),
        ],
      },
    },
  }
}

/** Compile the same intent graph into private menus and exact text triggers. */
export function privateCommandHelp(
  base: string,
  participationPath: (action: Participation) => string,
) {
  const replies = new Map<string, string | ReturnType<typeof menuReply>>()
  const registered = new Map<string, Intent>()
  function visit(intent: Intent, parent?: string) {
    const text = typeof intent === 'string' ? intent : intent.text
    // A shared leaf may appear under multiple parents, but a trigger has one owner.
    if (registered.has(text)) {
      if (registered.get(text) !== intent) throw new Error('Duplicate LINE intent: ' + text)
      return
    }
    registered.set(text, intent)
    if (typeof intent === 'string') return
    if ('reply' in intent) {
      replies.set(intent.text, intent.reply)
      return
    }
    replies.set(intent.text, menuReply(intent, parent))
    for (const child of intent.children) visit(child, intent.text)
  }
  visit(privateIntentRegistry(base, participationPath))
  return Array.from(replies, ([text, publicReply]) => ({
    text,
    publicReply,
    inlineReply: true as const,
    requiresSubject: true,
    conversations: ['user'] as const,
  }))
}
