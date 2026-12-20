import { createServer } from 'node:http'
import { once } from 'node:events'
import { reviewEvent, startReviewTrial } from '../../mocks/line/line-review-trial.mock.ts'

// Loopback-only walkthrough. Render only messages accepted by the local LINE simulator.
const trial = await startReviewTrial()
const escape = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function page() {
  const status = trial.read()?.status
  const latest = trial.pushes.at(-1)?.message
  const pending = status === 'pending'
  const submit = !status || status === 'rejected'
  const buttons =
    latest?.quickReply?.items
      ?.map(({ action }) =>
        action?.type === 'postback' && action.data
          ? `<button formaction="/${encodeURIComponent(action.data)}">${escape(action.label ?? '')}</button>`
          : '',
      )
      .join('') ?? ''
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LINE 人工審核試用</title>
 <style>
 *{box-sizing:border-box}body{font:16px/1.7 system-ui;color:#15332d;background:#f3f6f4;margin:8vh auto;padding:0 20px;max-width:850px}
 small{color:#43655e;letter-spacing:.09em}h1{margin:6px 0 28px}h2{font-size:18px;margin:0}
 main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:20px}
 section{background:white;padding:24px;border:1px solid #dae4df;border-radius:18px}
 p{white-space:pre-line;background:#edf5f1;padding:16px;border-radius:4px 16px 16px;min-height:110px}
 button{font:inherit;font-weight:600;background:#087656;color:white;padding:10px 24px;border:0;border-radius:28px;cursor:pointer}
 button+button{background:#f8e8e6;color:#89332b;margin-left:10px}button:hover{filter:brightness(.9)}
 </style><small>LINE ／ 本機模擬 · 合成資料</small><h1>企業資料人工核對</h1><main>
 <section><h2>申請人</h2><p>${pending ? '已送件，等待人工審核。' : escape(latest?.text ?? '測試企業有限公司 · r1')}</p>
 ${submit ? '<form method="post" action="/submit"><button>申請開通</button></form>' : ''}</section>
 <section><h2>審核員</h2><p>${pending ? escape(latest?.text ?? '尚未收到推播') : status ? '已記錄審核結果。' : '目前沒有待審案件。'}</p>
 <form method="post">${pending ? buttons : ''}</form></section></main>
 <footer>同一頁模擬兩個 LINE 帳號。核對僅供試用，關閉程序即清除。</footer></html>`
}
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
  )
  if (req.headers.host !== new URL(origin).host) {
    res.writeHead(403).end()
    return
  }
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(page())
    return
  }
  if (req.method !== 'POST' || req.headers.origin !== origin) {
    res.writeHead(403).end()
    return
  }
  try {
    const action = trial.pushes
      .at(-1)
      ?.message.quickReply?.items?.map((item) => item.action)
      .find((a) => a?.type === 'postback' && a.data && req.url === '/' + encodeURIComponent(a.data))
    const request =
      req.url === '/submit'
        ? reviewEvent('owner')
        : action?.type === 'postback' && action.data
          ? reviewEvent('reviewer', action.data)
          : null
    if (!request) {
      res.writeHead(409).end('Stale action')
      return
    }
    const response = await trial.webhook(request)
    if (!response.ok) {
      res.writeHead(response.status).end()
      return
    }
    res.writeHead(303, { location: '/' }).end()
  } catch (error) {
    console.error(error)
    res.writeHead(500).end('Trial interrupted. Restart the demo.')
  }
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const address = server.address()
if (!address || typeof address === 'string') throw Error('Missing loopback address')
const origin = 'http://127.0.0.1:' + address.port
console.log(origin)
