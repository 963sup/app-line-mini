import { useState, useRef } from 'react'
import { parseChatExport } from '../../../../infrastructure/integrations/line/chat-export.browser'
import { Input } from '@/shadcn/components/ui/input'

/** 匯入前先在使用者裝置核對匯出格式，選取新檔即撤回舊檔的讀取結果。 */
export function ChatImport() {
  const [rows, setRows] = useState<ReturnType<typeof parseChatExport>>([])
  const [status, setStatus] = useState('')
  const revision = useRef(0)
  return (
    <section className="grid gap-3">
      <h1>聊天記錄匯入預覽</h1>
      <label>
        選擇 LINE 匯出的 TXT（僅在本機預覽，最多 5 MiB）
        <Input
          type="file"
          accept=".txt,text/plain"
          onChange={async (e) => {
            const version = ++revision.current
            const file = e.target.files?.[0]
            setRows([])
            setStatus('')
            if (!file) return
            if (file.size > 5 * 1024 * 1024) {
              setStatus('檔案超過 5 MiB。')
              return
            }
            try {
              const rows = parseChatExport(await file.text())
              if (version !== revision.current) return
              setRows(rows.slice(0, 50))
              setStatus('辨識到 ' + rows.length + ' 則訊息，最多顯示前 50 則。')
            } catch {
              if (version === revision.current) setStatus('無法讀取檔案。')
            }
          }}
        />
      </label>
      <p role="status">{status}</p>
      <ol>
        {rows.map((row, i) => (
          <li key={i}>
            {row.date} {row.time}　{row.sender}　
            <span className="whitespace-pre-wrap">{row.text}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
