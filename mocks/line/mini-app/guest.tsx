import { useState } from 'react'
import { Button } from '../../../src/shadcn/components/ui/button'
import { Input } from '../../../src/shadcn/components/ui/input'
import { createRoot } from 'react-dom/client'
import '../../../src/app/styles/globals.css'
import { mockLoginSubjectKey, workspaceGuest } from '../../config/mock-values'
import type { messagingApi } from '@line/bot-sdk'

type Result = {
  reply?: string
  registered: boolean
  menu: string
  alias: string
  pages: Record<string, Array<messagingApi.Action>>
  base: string
  link?: string
}

function GuestChat() {
  const [result, show] = useState<Result>()
  const [tab, selectTab] = useState<string>()
  const [busy, wait] = useState(false)
  const [draft, edit] = useState('')
  const [error, fail] = useState(false)
  async function send(text: string) {
    wait(true)
    fail(false)
    try {
      const response = await fetch('/__mock/guest', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: text,
      })
      if (!response.ok) throw Error()
      show(await response.json())
      selectTab(undefined)
      edit('')
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
  }
  function openApp(uri: string) {
    if (!result || !(uri === result.base || uri.startsWith(result.base + '/'))) return fail(true)
    const route = new URL(uri.slice(result.base.length) || '/', window.location.origin)
    if (route.origin !== window.location.origin) return fail(true)
    const app = window.open('about:blank', '_blank')
    if (!app) return fail(true)
    app.opener = null
    app.sessionStorage.setItem(mockLoginSubjectKey, workspaceGuest.subject)
    app.location.replace(route.href)
  }
  function activate(action: messagingApi.Action) {
    if (action.type === 'message' && action.text) return void send(action.text)
    if (action.type === 'uri' && action.uri) return openApp(action.uri)
    if (
      action.type === 'richmenuswitch' &&
      action.richMenuAliasId &&
      result?.pages[action.richMenuAliasId]
    )
      return selectTab(action.richMenuAliasId)
    fail(true)
  }
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold">LINE 私聊模擬</h2>
      <Button disabled={busy} variant="outline" onClick={() => void send('')}>
        {result ? '重新追蹤' : '加入好友'}
      </Button>
      {error && <p role="alert">模擬服務無法確認結果，請重試。</p>}
      {result && (
        <>
          <p role="status">
            {result.menu} Menu · {result.registered ? '已註冊' : '訪客'}
          </p>
          {result.reply && <p>{result.reply}</p>}
          {result.link && (
            <Button disabled={busy} onClick={() => openApp(result.link!)}>
              開啟摘要邀請連結
            </Button>
          )}
          <div className="grid grid-cols-2 gap-2">
            {result.pages[tab ?? result.alias].map((action, i) => (
              <Button key={i} variant="outline" disabled={busy} onClick={() => activate(action)}>
                {action.label}
              </Button>
            ))}
          </div>
          {result.menu === 'Guest' && (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (draft.trim() && !busy) void send(draft.trim())
              }}
            >
              <Input
                aria-label="私聊訊息"
                disabled={busy}
                value={draft}
                onChange={(event) => edit(event.target.value)}
                maxLength={100}
              />
              <Button type="submit" disabled={busy || !draft.trim()}>
                送出
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  )
}

createRoot(document.getElementById('chat')!).render(<GuestChat />)
