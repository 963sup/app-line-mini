import * as msg from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import {
  contract,
  type PointsInput,
} from '../../../contexts/points/contracts/operations/points/points.contract'
import { PointsLedger } from './points-ledger'

const operations = {
  program: ['create'],
  account: ['read'],
  authorization: ['authorize'],
  transaction: ['grant', 'deduct', 'reverse'],
} as const
const labels: Record<PointsInput['action'], string> = {
  get list() {
    return msg.label_my_points_account()
  },
  get authorize() {
    return msg.label_configure_award_authorization()
  },
  get create() {
    return msg.create_points_plan()
  },
  get read() {
    return msg.label_view_ledger()
  },
  get grant() {
    return msg.award()
  },
  get deduct() {
    return msg.deduct()
  },
  get reverse() {
    return msg.reverse()
  },
}

/** Playground uses the same source forms and RPCs, constrained to the selected operation. */
export function PointsOperations({
  subject,
  enterpriseId,
  organizationId,
  resource,
}: {
  subject: string
  enterpriseId: string
  organizationId?: string
  resource: keyof typeof operations
}) {
  const [operation, select] = useState<PointsInput['action']>()
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        {operations[resource].map((action) => (
          <Button
            key={action}
            variant={operation === action ? 'default' : 'outline'}
            data-operation-id={contract.actions[action].operationId}
            aria-pressed={operation === action}
            onClick={() => select(action)}
          >
            {labels[action]}
          </Button>
        ))}
      </div>
      {operation && (
        <PointsLedger
          key={JSON.stringify([subject, enterpriseId, organizationId, operation])}
          subject={subject}
          enterpriseId={enterpriseId}
          organizationId={organizationId}
          operation={operation}
        />
      )}
    </div>
  )
}
