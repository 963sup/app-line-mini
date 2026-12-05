import { useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ContractDocument } from '../../../integrations/openai/contract-document'
import { failureText } from '../../../integrations/http/failure-text'
import { run as read } from '../adapters/in/read-contracts.functions'
import { run as write } from '../adapters/in/write-contract.functions'
import { contractKeys } from './query-keys'

export function ContractInjection({ subject, repositoryId, items, evidence, onSaved }: {
  subject: string; repositoryId: string; items: ContractDocument['items']; evidence: ReactNode
  onSaved: () => void
}) {
  const cache = useQueryClient()
  const [id, select] = useState('')
  const receipt = useRef<{ payload: string; id: string } | null>(null)
  const list = useQuery({
    queryKey: [...contractKeys.scope(subject, repositoryId), 'injection-targets'],
    queryFn: async () => {
      const result = await read({ data: { subject, repositoryId } })
      if (result.status !== 'ok') throw result
      return result.contracts ?? []
    },
  })
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      const target = list.data?.find(contract => contract.id === id)
      if (!target) throw new Error('請選擇合約')
      const data = { ...Object.fromEntries(form), repositoryId, contractId: id, expectedVersion: target.version, items }
      const payload = JSON.stringify(data)
      if (receipt.current?.payload !== payload) receipt.current = { payload, id: crypto.randomUUID() }
      const result = await write({ data: { ...data, requestId: receipt.current.id } })
      if (result.status !== 'ok') {
        if (result.status === 'conflict') await list.refetch()
        throw result
      }
    },
    onSuccess: () => { onSaved(); void cache.invalidateQueries({ queryKey: contractKeys.scope(subject, repositoryId) }) },
  })
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (!list.data) return <p role="status">載入合約…</p>
  if (!list.data.length) return <p>此儲存庫尚無合約。</p>
  return <form onSubmit={e => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)) }}>
    <fieldset disabled={save.isPending} className="grid gap-2">
      <label>目標合約 <select required value={id} onChange={e => select(e.target.value)}>
        <option value="">選擇合約</option>
        {list.data.map(contract => <option key={contract.id} value={contract.id}>{contract.title}</option>)}
      </select></label>
      {evidence}
      <button disabled={!id || !items.length}>確認注入履約標的</button>
    </fieldset>
    {save.isError && <p role="alert">{failureText(save.error)}</p>}
  </form>
}
