import { Link } from '@tanstack/react-router'
import { RepositoryTargetLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { Suspense } from 'react'
import type { ComponentProps } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

import { CheckoutUpdates as Updates } from '../../../features/finance/disbursement/finance-disbursement.entry'

export function CheckoutUpdates(props: Omit<ComponentProps<typeof Updates>, 'renderSource'>) {
  return (
    <Suspense fallback={<p>{m.loading_financial_history()}</p>}>
      <Updates
        {...props}
        renderPoints={(enterprise) => (
          <Link
            className="underline"
            to="/points"
            search={{ workspace: props.subject, team: undefined, enterprise }}
          >
            {m.open_points_page()}
          </Link>
        )}
        renderSource={(ownerId, repositoryId, session) => (
          <RepositoryTargetLink
            className="underline"
            to="/repositories/$ownerId/$repositoryId/actions/activity"
            params={{ ownerId, repositoryId }}
            search={{ session }}
          >
            {m.checkout_source()}
          </RepositoryTargetLink>
        )}
      />
    </Suspense>
  )
}
