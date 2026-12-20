import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { admissionCommands } from '@/contexts/governance/contracts/organization-client.api'
import { ownershipOptions, postAccountManagement } from './account-management-queries.model'

const labels = {
  create: m.affiliation_create,
  invite: m.affiliation_invite,
  organization: m.affiliation_organization,
  destination: m.affiliation_destination,
  approve: m.affiliation_approve,
  confirm: m.affiliation_confirm,
  resend: m.affiliation_resend,
  cancel: m.affiliation_cancel,
  transfer: m.affiliation_transfer,
}

export function EnterpriseOrganizations({
  accountId,
  subject,
  refresh,
}: {
  accountId: string
  subject: string
  refresh: () => Promise<void>
}) {
  const account = useQuery(ownershipOptions(subject, accountId))
  const [draft, setDraft] = useState(() => crypto.randomUUID())
  const change = useMutation({
    mutationFn: (fields: object) => postAccountManagement('manage-owners', fields),
    onSuccess: () => setDraft(crypto.randomUUID()),
    onSettled: async () => {
      await Promise.all([account.refetch(), refresh()])
    },
  })
  if (account.isError) return <p role="alert">{failureText(account.error)}</p>
  if (!account.data) return null
  const groups = admissionCommands(
    accountId,
    account.data.version,
    account.data.affiliations ?? [],
    draft,
  )
  return (
    <fieldset disabled={change.isPending} className="grid gap-3 py-3">
      {groups.map(({ id, delivery, actions }) => (
        <div key={id} className="grid gap-2 border-t pt-2">
          <code className="break-all">{id}</code>
          {delivery && m.affiliation_delivery({ count: delivery })}
          {delivery && !actions.length && m.affiliation_waiting()}
          {actions.map(({ operation, field, request }) => (
            <form
              key={operation + draft}
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                const value = formText(new FormData(event.currentTarget).get('value')).trim()
                change.mutate(request(value))
              }}
            >
              {field && (
                <Input
                  name="value"
                  required
                  maxLength={120}
                  placeholder={labels[field]()}
                  aria-label={labels[field]()}
                />
              )}
              {operation === 'transfer' && (
                <label>
                  <input type="checkbox" required /> {m.affiliation_acknowledge()}
                </label>
              )}
              <Button type="submit" variant="outline">
                {labels[operation]()}
              </Button>
            </form>
          ))}
        </div>
      ))}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {change.isSuccess && <p role="status">{m.affiliation_saved()}</p>}
    </fieldset>
  )
}
