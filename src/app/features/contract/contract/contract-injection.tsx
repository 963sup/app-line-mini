import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { useRef, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ContractDocument } from '../../../../contexts/contract/contracts/client.ts'
import { failureText } from '@/app/feedback/failure-text'
import { run as read } from '../../../../routes/functions/contract/contract/read-contracts.functions'
import { run as write } from '../../../../routes/functions/contract/contract/write-contract.functions'
import { contractKeys } from '../query-keys'

export function ContractInjection({
  subject,
  repositoryId,
  items,
  evidence,
  onSaved,
}: {
  subject: string
  repositoryId: string
  items: ContractDocument['items']
  evidence: ReactNode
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
      const target = list.data?.find((contract) => contract.id === id)
      if (!target) throw new Error(m.validation_select_contract())
      const data = {
        ...Object.fromEntries(form),
        repositoryId,
        contractId: id,
        expectedVersion: target.version,
        items,
      }
      const payload = JSON.stringify(data)
      if (receipt.current?.payload !== payload)
        receipt.current = { payload, id: crypto.randomUUID() }
      const result = await write({ data: { ...data, requestId: receipt.current.id } })
      if (result.status !== 'ok') {
        if (result.status === 'conflict') await list.refetch()
        throw result
      }
    },
    onSuccess: () => {
      onSaved()
      void cache.invalidateQueries({ queryKey: contractKeys.scope(subject, repositoryId) })
    },
  })
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (!list.data) return <p role="status">{m.loading_contracts()}</p>
  if (!list.data.length) return <p>{m.repository_no_contracts()}</p>
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(new FormData(e.currentTarget))
      }}
    >
      <fieldset disabled={save.isPending} className="grid gap-2">
        <label>
          {m.target_contract()}{' '}
          <NativeSelect required value={id} onChange={(e) => select(e.target.value)}>
            <NativeSelectOption value="">{m.select_contract()}</NativeSelectOption>
            {list.data.map((contract) => (
              <NativeSelectOption key={contract.id} value={contract.id}>
                {contract.title}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {evidence}
        <Button type="submit" disabled={!id || !items.length}>
          {m.confirm_insert_contract_items()}
        </Button>
      </fieldset>
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </form>
  )
}
