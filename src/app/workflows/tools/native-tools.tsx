import { useState, type ReactNode } from 'react'
import { Appointments } from '../../features/schedule/appointment'
import { RepositoryCalendarEntries } from '../../features/schedule/calendar-entry'
import { RepositoryAnnouncements } from '../../features/content/announcement'
import { RepositoryExpenseClaims } from '../../features/finance/expense-claim'
import { useRepositoryList } from '../../features/repository'
import { failureText } from '../../feedback/failure-text'
import { RepositoryTools, type NativeToolsInput } from '../../features/tools/native'

type Kind = NativeToolsInput['kind']
const nouns = {
  task: '待辦',
  event: '日期行程',
  reminder: '提醒',
  announcement: '公告',
  expense: '報帳',
}

export function NativeTools({
  subject,
  kind,
  owners,
  defaultOwner,
  defaultRepository = '',
  appointmentId,
  onChanged,
  renderEvidencePicker,
}: {
  subject: string
  kind: Kind
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  defaultRepository?: string
  appointmentId?: string
  onChanged(): Promise<void>
  renderEvidencePicker(repositoryId: string): ReactNode
}) {
  const [ownerId, setOwnerId] = useState(defaultOwner)
  const [repositoryId, setRepositoryId] = useState(defaultRepository)
  const directory = useRepositoryList(subject, ownerId)
  const target = { subject, kind, ownerId, repositoryId }
  const selected = directory.data?.repositories.some((repo) => repo.id === repositoryId)
  return (
    <section aria-label="直接管理事項" className="grid gap-3">
      <h2>直接管理{nouns[kind]}</h2>
      <label>
        業務帳戶{' '}
        <select
          value={ownerId}
          onChange={(event) => {
            setOwnerId(event.target.value)
            setRepositoryId('')
          }}
        >
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        業務儲存庫{' '}
        <select
          value={selected ? repositoryId : ''}
          onChange={(event) => setRepositoryId(event.target.value)}
        >
          <option value="">選擇儲存庫</option>
          {directory.data?.repositories.map((repo) => (
            <option key={repo.id} value={repo.id}>
              {repo.name}
            </option>
          ))}
        </select>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {repositoryId && directory.isPending && <p role="status">載入儲存庫…</p>}
      {repositoryId && directory.data && !selected && <p role="status">無法選取指定的儲存庫。</p>}
      {selected && kind === 'event' && (
        <Appointments
          key={JSON.stringify(['appointment', ownerId, repositoryId])}
          scope={target}
          initialId={
            ownerId === defaultOwner && repositoryId === defaultRepository
              ? appointmentId
              : undefined
          }
        />
      )}
      {selected && kind === 'task' && (
        <RepositoryTools
          key={JSON.stringify(target)}
          target={target}
          label={nouns[kind]}
          onChanged={onChanged}
        />
      )}
      {selected && (kind === 'event' || kind === 'reminder') && (
        <RepositoryCalendarEntries
          key={JSON.stringify(target)}
          scope={{ subject, ownerId, repositoryId }}
          kind={kind}
          onChanged={onChanged}
        />
      )}
      {selected && kind === 'announcement' && (
        <RepositoryAnnouncements
          key={JSON.stringify(target)}
          scope={{ subject, ownerId, repositoryId }}
          onChanged={onChanged}
        />
      )}
      {selected && kind === 'expense' && (
        <RepositoryExpenseClaims
          key={JSON.stringify(target)}
          scope={{ subject, ownerId, repositoryId }}
          evidencePicker={renderEvidencePicker(repositoryId)}
          onChanged={onChanged}
        />
      )}
    </section>
  )
}
