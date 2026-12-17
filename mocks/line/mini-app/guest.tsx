import { useState } from 'react'
import { Button } from '../../../src/shadcn/components/ui/button'
import { Input } from '../../../src/shadcn/components/ui/input'
import { workspaceGuest } from '../../config/mock-values'
import { completeMockLogin } from './init-mock'

type Result = { reply?: string; registered: boolean; menu: string; invited: boolean }

export function GuestChat() {
  const [result, show] = useState<Result>()
  const [wantsInvite, requestInvite] = useState(false)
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
      edit('')
    } catch {
      fail(true)
    } finally {
      wait(false)
    }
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
          {result.menu === 'Guest' && (
            <>
              <Button disabled={busy} onClick={() => void send('註冊')}>
                {result.registered ? '重新同步選單' : '開始註冊'}
              </Button>
              {!result.registered && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    requestInvite(true)
                    void send('註冊')
                  }}
                >
                  接受邀請
                </Button>
              )}
              {wantsInvite && <p>請先完成註冊，再到通知頁確認邀請。</p>}
              <Button variant="outline" disabled={busy} onClick={() => void send('選單說明')}>
                使用說明
              </Button>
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
            </>
          )}
          {result.invited && <p>邀請已送出，請在通知頁確認。</p>}
          {result.registered && (
            <Button
              disabled={busy}
              onClick={() => {
                if (result.invited || wantsInvite)
                  window.history.replaceState(null, '', '/notifications?panel=invitations')
                completeMockLogin(workspaceGuest.subject)
              }}
            >
              {result.invited || wantsInvite ? '查看邀請' : '進入 MINI App'}
            </Button>
          )}
        </>
      )}
    </section>
  )
}
