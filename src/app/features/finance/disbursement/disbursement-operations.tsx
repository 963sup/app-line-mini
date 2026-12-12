import * as v from 'valibot'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '../../../feedback/failure-text'
import {
  contract,
  type DisbursementInput,
} from '../../../../contexts/finance/contracts/operations/disbursement/disbursement.contract'
import { run } from '../../../../routes/functions/finance/disbursement/disbursement.functions'

type Target = Pick<
  Exclude<DisbursementInput, { action: 'history' }>,
  'enterpriseId' | 'organizationId' | 'repositoryId'
>
type Action = Exclude<DisbursementInput['action'], 'history'>
const labels: Record<Action, string> = {
  submit: '提交 Points 請款',
  read: '查閱請款或獎勵',
  list: '財務紀錄',
  approve: '批准並發點',
  reject: '拒絕請款',
  withdraw: '撤回請款',
  grant: '發放預算獎勵',
  recipients: '查閱發放對象',
  reverse: '沖銷並返還預算',
  reconcile: '核對來源交易',
}
const states = {
  pending: '待審',
  rejected: '已拒絕',
  withdrawn: '已撤回',
  executed: '已執行',
  reversed: '已沖銷',
} as const
import { disbursementQueryScope } from '../query-keys'

function FinancialAction({
  subject,
  target,
  action,
  evidencePicker,
  onCommitted,
}: {
  subject: string
  target: Target
  action: Action
  evidencePicker?: ReactNode
  onCommitted?: () => Promise<unknown>
}) {
  const cache = useQueryClient()
  const [after, setAfter] = useState<string>()
  const [recordId, setRecordId] = useState('')
  const [recipientId, setRecipientId] = useState('')
  const [recipientAfter, setRecipientAfter] = useState<string>()
  const base = { ...target, expectedSubject: subject }
  const decision =
    action === 'approve' || action === 'reject' || action === 'withdraw' || action === 'reverse'
  const needsRecord = decision || action === 'read' || action === 'reconcile'
  const roster = useQuery({
    queryKey: [...disbursementQueryScope(subject), 'recipients', target, recipientAfter ?? null],
    queryFn: () => run({ data: { ...base, action: 'recipients', after: recipientAfter } }),
    enabled: action === 'grant' || action === 'recipients',
    retry: false,
  })
  const recipients =
    roster.data && 'recipients' in roster.data && !roster.isFetching && !roster.isError
      ? roster.data
      : undefined
  const list = useQuery({
    queryKey: [...disbursementQueryScope(subject), target, after ?? null],
    queryFn: () => run({ data: { ...base, action: 'list', after } }),
    enabled: action === 'list' || needsRecord,
    retry: false,
  })
  const records =
    list.data && 'records' in list.data && !list.isFetching && !list.isError
      ? list.data.records
      : []
  const selected = records.find((record) => record.id === recordId)
  const [inputError, setInputError] = useState(false)
  const mutation = useMutation({
    mutationFn: (data: DisbursementInput) => run({ data }),
    onSuccess: async (result) => {
      if (result.status !== 'ok' || action === 'read' || action === 'reconcile') return
      await cache.invalidateQueries({ queryKey: disbursementQueryScope(subject) })
      await onCommitted?.()
    },
  })
  if (action === 'submit' && (!target.repositoryId || !target.organizationId))
    return <p>成員請款必須選擇組織儲存庫及其固定收據。</p>
  const result = mutation.data && 'record' in mutation.data ? mutation.data.record : undefined
  const display = (
    record: Pick<
      NonNullable<typeof result>,
      | 'id'
      | 'reason'
      | 'amount'
      | 'state'
      | 'beneficiaryId'
      | 'version'
      | 'transactionId'
      | 'reversalId'
    >,
  ) => (
    <div className="grid gap-1 text-sm">
      <p className="font-medium">
        {record.reason} · {record.amount.toLocaleString()} P · {states[record.state]}
      </p>
      <p className="break-all">受益人 {record.beneficiaryId}</p>
      <p className="break-all">
        意圖 {record.id} · v{record.version}
      </p>
      {record.transactionId && <p className="break-all">Points 原交易 {record.transactionId}</p>}
      {record.reversalId && <p className="break-all">沖銷交易 {record.reversalId}</p>}
    </div>
  )
  return (
    <section aria-label={labels[action]} className="ui-panel grid min-w-0 gap-3">
      {(action === 'list' || needsRecord) && (
        <>
          {list.isFetching && <p role="status">載入財務紀錄…</p>}
          {list.isError && <p role="alert">{failureText(list.error)}</p>}
          {list.data && list.data.status !== 'ok' && <p role="alert">{failureText(list.data)}</p>}
          {!list.isFetching && list.data?.status === 'ok' && !records.length && (
            <p>此頁沒有可讀的財務紀錄。</p>
          )}
          {action === 'list' && (
            <ul className="resource-list">
              {records.map((record) => (
                <li className="resource-list-row" key={record.id}>
                  {display(record)}
                </li>
              ))}
            </ul>
          )}
          {needsRecord && (
            <label className="grid gap-1">
              財務紀錄
              <NativeSelect
                value={recordId}
                disabled={mutation.isPending || mutation.isError}
                onChange={(e) => {
                  setRecordId(e.target.value)
                  mutation.reset()
                }}
              >
                <NativeSelectOption value="">選擇紀錄</NativeSelectOption>
                {records.map((record) => (
                  <NativeSelectOption key={record.id} value={record.id}>
                    {record.reason} · {record.amount} P · {states[record.state]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          )}
          {selected && display(selected)}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => void list.refetch()}
              disabled={list.isFetching || mutation.isPending}
            >
              重新讀取紀錄
            </Button>
            {after && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setAfter(undefined)
                  setRecordId('')
                }}
              >
                第一頁
              </Button>
            )}
            {list.data && 'nextCursor' in list.data && list.data.nextCursor && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setAfter(
                    list.data && 'nextCursor' in list.data
                      ? (list.data.nextCursor ?? undefined)
                      : undefined,
                  )
                  setRecordId('')
                }}
              >
                下一頁
              </Button>
            )}
          </div>
        </>
      )}
      {(action === 'grant' || action === 'recipients') && (
        <>
          {roster.isFetching && <p role="status">載入現行名冊…</p>}
          {roster.isError && <p role="alert">{failureText(roster.error)}</p>}
          {roster.data && roster.data.status !== 'ok' && (
            <p role="alert">{failureText(roster.data)}</p>
          )}
          {action === 'recipients' && (
            <ul className="resource-list">
              {recipients?.recipients.map((row) => (
                <li key={row.id} className="resource-list-row">
                  {row.name}
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            {recipientAfter && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setRecipientAfter(undefined)
                  setRecipientId('')
                }}
              >
                第一頁成員
              </Button>
            )}
            {recipients?.nextCursor && (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending || mutation.isError}
                onClick={() => {
                  setRecipientAfter(recipients.nextCursor ?? undefined)
                  setRecipientId('')
                }}
              >
                下一頁成員
              </Button>
            )}
          </div>
        </>
      )}
      {action !== 'list' && action !== 'recipients' && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            const form = new FormData(e.currentTarget)
            const string = (name: string) => String(form.get(name) ?? '').trim()
            const common = { ...base, action }
            let input: unknown
            if (action === 'submit')
              input = {
                ...common,
                id: crypto.randomUUID(),
                amount: Number(form.get('amount')),
                reason: string('reason'),
                evidence: { fileId: string('fileId'), revisionId: string('revisionId') },
              }
            else if (action === 'grant')
              input = {
                ...common,
                id: crypto.randomUUID(),
                amount: Number(form.get('amount')),
                reason: string('reason'),
                beneficiaryId: string('beneficiaryId'),
              }
            else if (decision)
              input = {
                ...common,
                id: selected?.id,
                version: selected?.version,
                ...(action === 'reverse' && { reason: string('reason') }),
              }
            else input = { ...common, id: selected?.id }
            const parsed = v.safeParse(contract.input, input)
            setInputError(!parsed.success)
            if (parsed.success) mutation.mutate(parsed.output)
          }}
        >
          {action === 'grant' && (
            <label className="grid gap-1">
              受益用戶
              <NativeSelect
                name="beneficiaryId"
                value={recipientId}
                disabled={mutation.isPending || mutation.isError}
                onChange={(e) => setRecipientId(e.target.value)}
                required
              >
                <NativeSelectOption value="">選擇成員</NativeSelectOption>
                {recipients?.recipients.map((row) => (
                  <NativeSelectOption key={row.id} value={row.id}>
                    {row.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          )}
          {(action === 'submit' || action === 'grant') && (
            <label className="grid gap-1">
              Points 數量
              <Input
                name="amount"
                type="number"
                min={1}
                max={Number.MAX_SAFE_INTEGER}
                step={1}
                required
              />
            </label>
          )}
          {(action === 'submit' || action === 'grant' || action === 'reverse') && (
            <label className="grid gap-1">
              用途／原因
              <Input name="reason" maxLength={512} required />
            </label>
          )}
          {action === 'submit' && (evidencePicker ?? <p>必須選擇固定收據。</p>)}
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              mutation.isError ||
              (needsRecord && !selected) ||
              (action === 'grant' &&
                !recipients?.recipients.some((row) => row.id === recipientId)) ||
              (action === 'submit' && !evidencePicker)
            }
          >
            {labels[action]}
          </Button>
        </form>
      )}
      {inputError && <p role="alert">請確認範圍、數量、受益人與必要證據。</p>}
      {mutation.variables && 'id' in mutation.variables && (
        <p className="text-xs break-all">本次意圖 {mutation.variables.id}</p>
      )}
      {mutation.isError && (
        <>
          <p role="alert">{failureText(mutation.error)}。請重送原意圖以確認結果。</p>
          {mutation.variables && (
            <Button variant="outline" onClick={() => mutation.mutate(mutation.variables!)}>
              重送原操作
            </Button>
          )}
        </>
      )}
      {mutation.data && mutation.data.status !== 'ok' && (
        <p role="alert">{failureText(mutation.data)}</p>
      )}
      {result && (
        <div role="status" className="grid gap-2">
          <p>操作已完成</p>
          {display(result)}
        </div>
      )}
      {mutation.data && 'reconciliation' in mutation.data && (
        <p role="status">
          {
            {
              matched: '原始交易與財務紀錄一致',
              mismatch: '來源交易不一致',
              'not-executed': '尚無已執行交易',
            }[mutation.data.reconciliation]
          }
        </p>
      )}
    </section>
  )
}

/** Reuses the same authorized source interaction in Playground and Finance pages. */
export function DisbursementOperations({
  subject,
  target,
  actions,
  evidencePicker,
  onCommitted,
}: {
  subject: string
  target: Target
  actions: readonly Action[]
  evidencePicker?: ReactNode
  onCommitted?: () => Promise<unknown>
}) {
  const [action, select] = useState<Action>()
  return (
    <section aria-label="財務意圖操作" className="grid min-w-0 gap-3">
      <div role="group" aria-label="財務具名操作" className="flex flex-wrap gap-2">
        {actions.map((intent) => (
          <Button
            key={intent}
            type="button"
            variant={intent === action ? 'default' : 'outline'}
            data-operation-id={contract.actions[intent].operationId}
            aria-pressed={action === intent}
            onClick={() => select(intent)}
          >
            {labels[intent]}
          </Button>
        ))}
      </div>
      {action && (
        <FinancialAction
          key={JSON.stringify([subject, target, action])}
          subject={subject}
          target={target}
          action={action}
          evidencePicker={action === 'submit' ? evidencePicker : undefined}
          onCommitted={onCommitted}
        />
      )}
    </section>
  )
}
