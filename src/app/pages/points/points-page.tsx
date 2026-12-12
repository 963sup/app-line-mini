import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { PointsLedger } from '../../features/points'

/** Composes the organization selector and the scoped ledger; routes own URL state. */
export function PointsPage({
  subject,
  organizations,
  organizationId,
  selectOrganization,
}: {
  subject: string
  organizations: readonly { id: string; name: string }[]
  organizationId?: string
  selectOrganization: (id: string) => void
}) {
  const selected = organizationId
    ? organizations.find(({ id }) => id === organizationId)
    : organizations[0]
  return (
    <div className="grid gap-4">
      <h1>Points</h1>
      {organizations.length > 0 ? (
        <>
          <label className="grid gap-1">
            發行組織
            <NativeSelect
              className="w-full max-w-full"
              value={selected?.id ?? ''}
              onChange={(e) => selectOrganization(e.target.value)}
            >
              {!selected && (
                <NativeSelectOption value="" disabled>
                  選擇組織
                </NativeSelectOption>
              )}
              {organizations.map(({ id, name }) => (
                <NativeSelectOption key={id} value={id}>
                  {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          {selected ? (
            <PointsLedger
              key={JSON.stringify([subject, selected.id])}
              subject={subject}
              organizationId={selected.id}
            />
          ) : (
            <p role="alert">無法存取指定組織的積分帳本。</p>
          )}
        </>
      ) : (
        <p>目前沒有可使用的組織積分計畫。</p>
      )}
    </div>
  )
}
