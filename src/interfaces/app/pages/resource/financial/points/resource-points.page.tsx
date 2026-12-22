import { CheckoutUpdates } from '../../../../widgets/checkout-updates/checkout-updates-public.entry'
import { renderCheckoutSource } from '../../../../layouts/repository/repository-navigation-entry.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import {
  PointsLedger,
  usePointsWallets,
} from '../../../../features/finance/points/finance-points.entry'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { AccountDirectoryEntry } from '../../../../../../contexts/governance/contracts/organization-client.api'

/** Workspace defines the operating scope; the user's wallet selector is not a second authority. */
export function PointsPage({
  subject,
  accounts,
  selected,
  enterprise,
  selectWallet,
}: {
  subject: string
  accounts: ReadonlyArray<AccountDirectoryEntry>
  selected?: AccountDirectoryEntry
  enterprise?: string
  selectWallet: (id: string) => void
}) {
  const names = Object.fromEntries(accounts.map(({ id, name }) => [id, name]))
  const organization = selected?.kind === 'Organization' ? selected : undefined
  const personal = !selected || selected.kind === 'User'
  const wallets = usePointsWallets(subject, personal ? 'load' : 'off')
  const enterpriseId = personal
    ? (enterprise ?? wallets.data?.enterpriseIds[0])
    : selected.kind === 'Enterprise'
      ? selected.id
      : organization?.enterpriseId
  return (
    <div className="grid gap-4">
      <h1>{m.points()}</h1>
      {personal && (
        <label className="grid gap-1">
          {m.points_account()}
          <NativeSelect value={enterpriseId ?? ''} onChange={(e) => selectWallet(e.target.value)}>
            <NativeSelectOption value="" disabled>
              {m.select_points_account()}
            </NativeSelectOption>
            {(wallets.data?.enterpriseIds ?? []).map((id) => (
              <NativeSelectOption key={id} value={id}>
                {names[id] ?? id}
              </NativeSelectOption>
            ))}
            {enterpriseId && !(wallets.data?.enterpriseIds ?? []).includes(enterpriseId) && (
              <NativeSelectOption value={enterpriseId}>
                {names[enterpriseId] ?? enterpriseId}
              </NativeSelectOption>
            )}
          </NativeSelect>
        </label>
      )}
      {personal && wallets.isError && <p role="alert">{failureText(wallets.error)}</p>}
      {personal && wallets.isPending && <p role="status">{m.loading_points_account()}</p>}
      {organization && !enterpriseId && <p>{m.independent_org_cannot_issue()}</p>}
      {enterpriseId ? (
        <PointsLedger
          key={JSON.stringify([subject, enterpriseId, organization?.id, personal])}
          subject={subject}
          enterpriseId={enterpriseId}
          organizationId={organization?.id}
          personal={personal}
          renderCheckout={(id, transactionId) => (
            <CheckoutUpdates
              renderSource={renderCheckoutSource}
              subject={subject}
              enterpriseId={enterpriseId}
              ids={[id]}
              transactionId={transactionId}
            />
          )}
          organizationNames={names}
        />
      ) : (
        !wallets.isPending && <p>{m.no_enterprise_points_accounts()}</p>
      )}
    </div>
  )
}
