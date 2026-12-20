import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/directory/read-public-summary.functions'
import {
  isEnterpriseId,
  isOrganizationId,
} from '../../../../../contexts/governance/contracts/organization-client.api'

export async function loadPublicTitle(
  kind: 'Enterprise' | 'Organization',
  accountId: string,
  signal: AbortSignal,
) {
  if (!(kind === 'Enterprise' ? isEnterpriseId(accountId) : isOrganizationId(accountId)))
    return null
  const result = await run({ data: { accountId }, signal })
  return result.status === 'ok' ? result.title : null
}

export function PublicAccountSummary({ title }: { title: string | null }) {
  if (!title) return <p role="alert">{m.account_unavailable()}</p>
  return (
    <section className="ui-panel-spacious">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p>{m.visibility_public()}</p>
    </section>
  )
}

export async function loadNamedTitle(
  input: { username: string; slug?: string } | { enterprise: string },
  signal: AbortSignal,
) {
  const result = await run({ data: input, signal })
  return result.status === 'ok' ? result.title : null
}
