import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { RepositoryEvidencePicker, useRepositoryList } from '../../../contexts/repository/ui'
import { ContractInjection, itemFields } from '../../../contexts/contract/ui'
import { RecognitionTool } from '../../../integrations/openai/ui'
import type { ContractDocument } from '../../../integrations/openai/contract-document'
import { failureText } from '../../../integrations/http/failure-text'
import { useWorkspace } from '../-workspace-context'

export const Route = createFileRoute('/_workspace/tools/recognition')({ component: Page })

function Page() {
  const workspace = useWorkspace()
  if (!workspace) return null
  return <Review key={workspace.account.id} subject={workspace.account.id} ownerId={workspace.selected?.id ?? workspace.account.id} />
}

function Review({ subject, ownerId }: { subject: string; ownerId: string }) {
  const [draft, setDraft] = useState<ContractDocument>()
  const [saved, setSaved] = useState(false)
  return <section className="grid gap-3">
    <RecognitionTool onRecognized={document => { setSaved(false); setDraft(document) }} />
    {saved && <p role="status">已將履約標的注入合約。</p>}
    {draft && <>
      <h2>辨識草稿</h2>
      <p>{draft.title} · {draft.partyA}／{draft.partyB}</p><p>{draft.terms}</p>
      {draft.items.map((item, index) => <fieldset key={index} className="grid gap-1">
        <legend>履約標的 {index + 1}</legend>
        {itemFields.map(([name, label]) => <label key={name}>{label}
          <input value={item[name]} onChange={e => setDraft({ ...draft, items: draft.items.map((row, i) =>
            i === index ? { ...row, [name]: e.target.value } : row) })} />
        </label>)}
      </fieldset>)}
      {draft.items.length ? <Destination key={ownerId} subject={subject} ownerId={ownerId} items={draft.items}
        onSaved={() => { setDraft(undefined); setSaved(true) }} /> : <p>文件未辨識出履約標的。</p>}
    </>}
  </section>
}

function Destination({ subject, ownerId, items, onSaved }: {
  subject: string; ownerId: string; items: ContractDocument['items']; onSaved: () => void
}) {
  const [id, select] = useState('')
  const query = useRepositoryList(subject, ownerId)
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return <p role="status">載入儲存庫…</p>
  const repositories = query.data.canCreate ? query.data.repositories.filter(repo => !repo.archived) : []
  if (!repositories.length) return <p>此工作區沒有可寫入的儲存庫。</p>
  return <>
    <label>目標儲存庫 <select value={id} onChange={e => select(e.target.value)}>
      <option value="">選擇儲存庫</option>
      {repositories.map(repo => <option key={repo.id} value={repo.id}>{repo.name}</option>)}
    </select></label>
    {repositories.some(repo => repo.id === id) && <ContractInjection key={id} subject={subject} repositoryId={id}
      items={items} onSaved={onSaved} evidence={<RepositoryEvidencePicker scope={{ subject, repositoryId: id }} />} />}
  </>
}
