import { useMutation, useQueryClient } from '@tanstack/react-query'
import { refreshFamilies } from '../../../query/query-refresh.model'
import type { DisbursementInput } from '../../../../../contexts/operations/contracts/resource-disbursement-disbursement.contract'
import { run } from '../../../../../contexts/operations/adapters/inbound/functions/resource/financial/disbursement/disbursement.functions'
import { budgetQueryScope, disbursementQueryScope, pointsScope } from '../finance-query-keys.model'

/** The caller can retry the original variables explicitly after a lost response.
 * A read cannot move money. Only a posting can invalidate both budget and ledger views. */
export function useDisbursementMutation(subject: string) {
  const cache = useQueryClient()
  return useMutation({
    networkMode: 'always',
    retry: false,
    gcTime: 0,
    mutationFn: (data: DisbursementInput) => run({ data }),
    async onSettled(result, error, { action }) {
      if (!error && result?.status !== 'ok') return
      if (
        action === 'read' ||
        action === 'history' ||
        action === 'reconcile' ||
        action === 'list' ||
        action === 'recipients'
      )
        return
      await refreshFamilies(cache, [disbursementQueryScope(subject)])
      if (action === 'approve' || action === 'grant' || action === 'reverse')
        await refreshFamilies(cache, [pointsScope(subject), budgetQueryScope(subject)])
    },
  })
}
