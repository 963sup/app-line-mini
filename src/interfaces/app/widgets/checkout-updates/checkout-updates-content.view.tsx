import { Link } from '@tanstack/react-router'
import { Suspense } from 'react'
import type { ComponentProps } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

import { CheckoutUpdates as Updates } from '../../features/finance/disbursement/finance-disbursement.entry'

export function CheckoutUpdates(props: Omit<ComponentProps<typeof Updates>, 'renderPoints'>) {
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
      />
    </Suspense>
  )
}
