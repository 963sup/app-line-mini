import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AccountDirectoryEntry } from '../../../../contexts/account/contracts/client'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '../../../../shadcn/components/ui/native-select'
import { failureText } from '../../../feedback/failure-text'
import { accountDirectoryScope } from '../directory/account-directory'
import { accountManagementScope } from '../query-keys'
import { CreateOwnerAccount } from './create-owner-account'
import { AccountManagement } from '../governance/governance-panels'
import { ownershipOptions, postAccountManagement } from './account-management-queries'

type Kind = 'Organization' | 'Enterprise'

/** Presents separately selectable account intents using the existing ownership endpoint and query. */
export function AccountResourceOperations({
  kind,
  subject,
  accounts,
  allowDelete,
  renderReadLink,
}: {
  kind: Kind
  subject: string
  accounts: readonly AccountDirectoryEntry[]
  allowDelete: boolean
  renderReadLink: (account: AccountDirectoryEntry) => ReactNode
}) {
  const client = useQueryClient()
  const [targetId, setTargetId] = useState('')
  const [initialOrganizationId, setInitialOrganizationId] = useState('')
  const label = kind === 'Organization' ? '組織' : '企業'
  const eligibleOrganizations = accounts.filter(
    (entry) => entry.kind === 'Organization' && entry.canCreateEnterprise,
  )
  const creationScope =
    kind === 'Organization'
      ? accounts.find((entry) => entry.kind === 'User' && entry.id === subject)
      : eligibleOrganizations.find((entry) => entry.id === initialOrganizationId)
  const targets = accounts.filter((entry) => entry.kind === kind)
  const target = targets.find((entry) => entry.id === targetId)
  const refreshDirectory = () =>
    client.invalidateQueries({ queryKey: accountDirectoryScope(subject) })

  return (
    <div className="grid gap-3">
      <details className="ui-panel">
        <summary className="cursor-pointer font-medium">{m.create()}</summary>
        {kind === 'Enterprise' && (
          <label className="mt-2 grid gap-1">
            {m.initial_organization()}
            <NativeSelect
              value={creationScope?.id ?? ''}
              onChange={(event) => setInitialOrganizationId(event.target.value)}
            >
              <NativeSelectOption value="">{m.select_initial_organization()}</NativeSelectOption>
              {eligibleOrganizations.map((entry) => (
                <NativeSelectOption key={entry.id} value={entry.id}>
                  {entry.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )}
        {creationScope ? (
          <CreateOwnerAccount
            key={creationScope.id}
            selected={creationScope}
            only={kind === 'Organization' ? 'organization' : 'enterprise'}
            onCreated={(id) => {
              setTargetId(id)
              void refreshDirectory()
            }}
          />
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            {kind === 'Enterprise'
              ? m.select_eligible_initial_org()
              : m.personal_account_required()}
          </p>
        )}
      </details>
      <label className="grid gap-1">
        {m.select()}
        {label}
        <NativeSelect
          value={target?.id ?? ''}
          onChange={(event) => setTargetId(event.target.value)}
        >
          <NativeSelectOption value="">
            {m.select()}
            {label}
          </NativeSelectOption>
          {targets.map((entry) => (
            <NativeSelectOption key={entry.id} value={entry.id}>
              {entry.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {target ? (
        <AccountTargetOperations
          key={subject + ':' + target.id}
          subject={subject}
          account={target}
          kind={kind}
          allowDelete={allowDelete}
          renderReadLink={renderReadLink}
          refreshDirectory={refreshDirectory}
          onDeleted={() => setTargetId('')}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{m.selected_resource_actions()}</p>
      )}
    </div>
  )
}

function AccountTargetOperations({
  subject,
  account,
  kind,
  allowDelete,
  renderReadLink,
  refreshDirectory,
  onDeleted,
}: {
  subject: string
  account: AccountDirectoryEntry
  kind: Kind
  allowDelete: boolean
  renderReadLink: (account: AccountDirectoryEntry) => ReactNode
  refreshDirectory: () => Promise<void>
  onDeleted: () => void
}) {
  const client = useQueryClient()
  const ownership = useQuery(ownershipOptions(subject, account.id))
  const [confirmation, setConfirmation] = useState('')
  const remove = useMutation({
    mutationFn: (expectedVersion: number) =>
      postAccountManagement('manage-owners', {
        action: 'delete',
        accountId: account.id,
        expectedVersion,
      }),
    onSuccess: async () => {
      onDeleted()
      await refreshDirectory()
    },
    onSettled: () =>
      client.invalidateQueries({
        queryKey: accountManagementScope(subject, account.id),
      }),
  })
  const version = ownership.isSuccess ? ownership.data?.version : undefined

  return (
    <div className="grid gap-2">
      {renderReadLink(account)}
      {ownership.isPending && <p role="status">{m.loading_management_eligibility()}</p>}
      {ownership.isError && <p role="alert">{failureText(ownership.error)}</p>}
      {ownership.isSuccess && !ownership.data && (
        <p>{m.account_management_eligibility_required()}</p>
      )}
      {version !== undefined && (
        <details className="ui-panel">
          <summary className="cursor-pointer font-medium">{m.update_name()}</summary>
          <Suspense fallback={<p role="status">{m.loading_account_settings()}</p>}>
            <AccountManagement
              panel="settings"
              accountId={account.id}
              subject={subject}
              kind={kind}
              name={account.name}
              teams={[]}
              onAccountChanged={refreshDirectory}
            />
          </Suspense>
        </details>
      )}
      {allowDelete && version !== undefined && (
        <details className="ui-panel">
          <summary className="cursor-pointer font-medium">{m.delete()}</summary>
          <form
            className="mt-2 grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!remove.isPending && confirmation === account.name) remove.mutate(version)
            }}
          >
            <p className="text-sm text-muted-foreground">
              {m.local_playground_entry_description()}
            </p>
            <label className="grid gap-1">
              {m.type_name_confirm_delete({ name: account.name })}
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
            <Button
              type="submit"
              variant="destructive"
              disabled={remove.isPending || confirmation !== account.name}
            >
              {m.confirm_delete()}
            </Button>
            {remove.isError && <p role="alert">{failureText(remove.error)}</p>}
          </form>
        </details>
      )}
    </div>
  )
}
