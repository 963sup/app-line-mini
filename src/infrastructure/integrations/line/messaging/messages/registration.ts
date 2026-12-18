import { miniAppUrl } from '../../mini-app/url.ts'
import type { messagingApi } from '@line/bot-sdk'

type Card = {
  step: 'name' | 'username' | 'done' | 'restart' | 'conflict'
  title: string
  description: string
}

export function registrationReply(
  reply: (token: string, message: messagingApi.Message, operation: string) => Promise<void>,
) {
  return (token: string, text: string, card?: Card) => {
    if (!card) return reply(token, { type: 'text', text }, 'registration')
    const { step, title, description } = card
    const progress =
      step === 'name'
        ? '步驟 1 / 2　顯示名稱'
        : step === 'username'
          ? '步驟 2 / 2　公開 ID'
          : '工作區帳號'
    const action: messagingApi.Action | undefined =
      step === 'done'
        ? { type: 'uri', label: '開啟工作區', uri: miniAppUrl() }
        : step === 'restart'
          ? { type: 'message', label: '重新註冊', text: '註冊' }
          : step === 'conflict'
            ? undefined
            : { type: 'message', label: '取消註冊', text: '取消' }
    return reply(
      token,
      {
        type: 'flex',
        altText: progress + '｜' + text,
        contents: {
          type: 'bubble',
          body: {
            type: 'box',
            layout: 'vertical',
            spacing: 'lg',
            contents: [
              { type: 'text', text: progress, color: '#087F46', weight: 'bold', size: 'sm' },
              {
                type: 'text',
                text: title,
                weight: 'bold',
                size: 'xl',
                wrap: true,
                color: '#142B24',
              },
              { type: 'text', text: description, color: '#465D55', size: 'md', wrap: true },
            ],
            backgroundColor: '#FFFFFF',
          },
          ...(action && {
            footer: {
              type: 'box',
              layout: 'vertical',
              backgroundColor: '#FFFFFF',
              contents: [
                {
                  type: 'button',
                  action,
                  style: step === 'done' || step === 'restart' ? 'primary' : 'link',
                  color: '#087F46',
                  height: 'sm',
                },
              ],
            },
          }),
        },
      },
      'registration',
    )
  }
}
