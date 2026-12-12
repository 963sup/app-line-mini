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
  list: '我的積分帳戶',
  authorize: '設定發放授權',
  create: '建立積分計畫',
  read: '查閱帳本',
  grant: '發放',
  deduct: '扣除',
  reverse: '沖銷',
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
