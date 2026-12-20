import { miniAppUrl } from '../../mini-app/line-url.protocol.ts'
import type { messagingApi } from '@line/bot-sdk'

type Card =
  | {
      step: 'confirm'
      title: string
      description: string
      displayName: string
      username: string
      confirmData: string
      cancelData: string
    }
  | { step: 'done' | 'restart' | 'conflict'; title: string; description: string }

export function registrationReply(
  reply: (token: string, message: messagingApi.Message, operation: string) => Promise<void>,
) {
  return (token: string, text: string, card?: Card) => {
    if (!card) return reply(token, { type: 'text', text }, 'registration')
    const { step, title, description } = card
    const actions: Array<messagingApi.Action> =
      step === 'confirm'
        ? [
            {
              type: 'postback',
              label: '確認註冊',
              data: card.confirmData,
              displayText: '確認註冊',
            },
            { type: 'postback', label: '取消', data: card.cancelData, displayText: '取消註冊' },
          ]
        : step === 'done'
          ? [{ type: 'uri', label: '開啟工作區', uri: miniAppUrl() }]
          : step === 'restart'
            ? [{ type: 'message', label: '重新註冊', text: '註冊' }]
            : []
    const contents: Array<messagingApi.FlexComponent> = [
      {
        type: 'text',
        text: step === 'confirm' ? 'LINE 帳戶' : '工作區帳戶',
        color: '#087F46',
        weight: 'bold',
        size: 'sm',
      },
      { type: 'text', text: title, weight: 'bold', size: 'xl', wrap: true, color: '#142B24' },
    ]
    if (step === 'confirm') {
      contents.push(
        { type: 'separator' },
        { type: 'text', text: '顯示名稱', color: '#465D55', size: 'xs' },
        {
          type: 'text',
          text: card.displayName,
          color: '#142B24',
          weight: 'bold',
          size: 'md',
          wrap: true,
        },
        { type: 'text', text: '公開 ID', color: '#465D55', size: 'xs' },
        { type: 'text', text: card.username, color: '#142B24', size: 'md', wrap: true },
        { type: 'separator' },
      )
    }
    contents.push({ type: 'text', text: description, wrap: true, color: '#465D55', size: 'sm' })
    return reply(
      token,
      {
        type: 'flex',
        altText: title + '｜' + description,
        contents: {
          type: 'bubble',
          body: {
            type: 'box',
            layout: 'vertical',
            spacing: 'md',
            contents,
            backgroundColor: '#FFFFFF',
          },
          ...(actions.length && {
            footer: {
              type: 'box',
              layout: 'vertical',
              spacing: 'sm',
              backgroundColor: '#FFFFFF',
              contents: actions.map((action, index) => ({
                type: 'button',
                action,
                style: index === 0 ? 'primary' : 'link',
                color: '#087F46',
                height: 'sm',
              })),
            },
          }),
        },
      },
      'registration',
    )
  }
}

export function registrationPrompt(group: boolean): messagingApi.TextMessage {
  if (group)
    return {
      type: 'text',
      text: '請開啟本官方帳號的 1 對 1 聊天，傳送「註冊」並確認。請勿在群組提供個人資料。',
    }
  return {
    type: 'text',
    text: '請先註冊。點選「開始註冊」即可帶入 LINE 名稱並自動產生公開 ID，確認後才會建立帳戶。',
    quickReply: {
      items: [{ type: 'action', action: { type: 'message', label: '開始註冊', text: '註冊' } }],
    },
  }
}
