import { useMemo, useState } from 'react'
import { useLiveQuery } from '@tanstack/react-db'
import { useMutation } from '@tanstack/react-query'
import { collection, doc, setDoc } from 'firebase/firestore'
import { firebaseFirestore } from '../../../integrations/firebase/client/firestore'
import { firestoreCollection } from '../../../integrations/firebase/client/firestore-collection'
import { failureText } from '../../../integrations/http/failure-text'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'

type IssueTemplate = { id: string; name: string; titles: string[] }

function library(subject: string) {
  return collection(firebaseFirestore(), 'users', subject, 'issueTemplates')
}

function useIssueTemplates(subject: string) {
  const rows = useMemo(() => firestoreCollection<IssueTemplate>(library(subject), document => ({
    id: document.id, name: document.get('name'), titles: document.get('titles').split('\n'),
  })), [subject])
  const query = useLiveQuery(rows)
  return { ...query, error: rows.getFailure() }
}

export function IssueTemplateLibrary({ subject }: { subject: string }) {
  const query = useIssueTemplates(subject)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [id, setId] = useState(() => crypto.randomUUID())
  const save = useMutation({
    mutationFn: async () => {
      const titles = text.split('\n').map(title => title.trim()).filter(Boolean)
      if (!name.trim() || !titles.length || titles.length > 50 || titles.some(title => title.length > 512))
        throw new Error('請輸入模板名稱與 1 至 50 個 Issue 標題，每個標題最多 512 字。')
      await setDoc(doc(library(subject), id), { name: name.trim(), titles: titles.join('\n') })
    },
    onSuccess: () => { setName(''); setText(''); setId(crypto.randomUUID()) },
  })
  return <section className="grid gap-4">
    <h1 className="text-2xl font-semibold">模板</h1>
    <form className="grid gap-3" onSubmit={event => { event.preventDefault(); save.mutate() }}>
      <fieldset disabled={save.isPending} className="grid gap-2">
        <label>模板名稱<Input required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Issue 標題（每行一項，依建立順序排列）
          <textarea required rows={5} className="block w-full rounded border p-2" value={text} onChange={e => setText(e.target.value)} />
        </label>
        <Button type="submit">儲存模板</Button>
      </fieldset>
      {save.isSuccess && <p role="status">模板已儲存。</p>}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </form>
    {query.status === 'error' && <p role="alert">{failureText(query.error)}</p>}
    {query.data.map(template => <article key={template.id}><h2>{template.name}</h2>
      <ol className="list-decimal pl-6">{template.titles.map((title, i) => <li key={i}>{title}</li>)}</ol>
    </article>)}
  </section>
}

export function IssueTemplatePicker({ subject, apply }: {
  subject: string; apply: (template: IssueTemplate) => Promise<void>
}) {
  const query = useIssueTemplates(subject)
  const [id, select] = useState('')
  const template = query.data.find(row => row.id === id)
  const run = useMutation({ mutationFn: async (selected: IssueTemplate) => apply(selected) })
  if (query.status === 'error') return <p role="alert">{failureText(query.error)}</p>
  if (query.status !== 'ready') return <p role="status">載入模板…</p>
  if (!query.data.length) return <p>請先在「工具 → 模板」儲存 Issue 範本。</p>
  return <fieldset disabled={run.isPending}>
    <label>Issue 模板 <select aria-label="Issue 模板" value={id} onChange={e => { select(e.target.value); run.reset() }}>
      <option value="">選擇模板</option>
      {query.data.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>
    {template && <ol className="list-decimal pl-6">{template.titles.map((title, i) => <li key={i}>{title}</li>)}</ol>}
    <Button disabled={!template || run.isSuccess} onClick={() => template && run.mutate(template)}>依序建立並連結 Issues</Button>
    {run.isError && <p role="alert">{failureText(run.error)}</p>}
    {run.isSuccess && <p role="status">已套用模板。</p>}
  </fieldset>
}
