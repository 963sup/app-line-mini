import type * as v from 'valibot'
import { adminFirestore } from '../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { withFirestoreTransactionScope } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import {
  userExpense,
  listUserExpenses,
} from '../../../infrastructure/persistence/finance/firestore/user-expense.server.ts'
import {
  expenseReceiptExists,
  saveExpenseReceipt,
} from '../../../infrastructure/persistence/content/firestore/expense-receipt.server.ts'
import {
  attachUserExpenseReceipt,
  manageExpenseClaim,
  saveUserExpenseDraft,
  submitUserExpenseDraft,
} from '../../../contexts/finance/contracts/application.ts'
import type { contract } from '../../../contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'
import { readAccountMemberships } from '../account/collaboration.server.ts'

type Input = Extract<v.InferOutput<typeof contract.input>, { expectedSubject: string }>

function receiptBytes(receipt: Extract<Input, { action: 'attachReceipt' }>['receipt']) {
  const bytes = Buffer.from(receipt.data, 'base64')
  if (bytes.length > 262_144 || bytes.toString('base64') !== receipt.data) return
  const signature = {
    'image/png': '89504e470d0a1a0a',
    'image/jpeg': 'ffd8ff',
    'application/pdf': '255044462d',
  }[receipt.mediaType]
  if (bytes.toString('hex', 0, signature.length / 2) === signature) return bytes
}

export async function performUserExpense(
  { subject }: Principal,
  input: Input,
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  if (input.action === 'personal') {
    const payers = (await readAccountMemberships(subject)).filter(({ id }) =>
      id.startsWith('organization:'),
    )
    const rows = await db.runTransaction((tx) => listUserExpenses(db, tx, subject), {
      readOnly: true,
    })
    return {
      status: 'ok',
      payers,
      drafts: rows.flatMap(({ draft }) => (draft ? [draft] : [])),
      claims: rows.flatMap(({ claim }) => (claim ? [claim] : [])),
    } as const
  }
  const { id } = input
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const userId = 'submitter' in input ? input.submitter : subject
      const stores = userExpense(db, tx, userId, id)
      const checkReceipt = (reference: { fileId: string; revisionId: string }) =>
        expenseReceiptExists(db, tx, userId, reference)
      if (
        input.action === 'createDraft' ||
        input.action === 'updateDraft' ||
        input.action === 'attachReceipt'
      ) {
        if (await stores.claim.read()) return { status: 'conflict' } as const
        if (input.action !== 'attachReceipt') {
          const { title, amount, currency } = input
          const version = input.action === 'updateDraft' ? input.version : undefined
          return saveUserExpenseDraft(
            { id, title, amount, currency, version },
            subject,
            stores.draft,
          )
        }
        const { receipt } = input
        const bytes = receiptBytes(receipt)
        if (!bytes) return { status: 'invalid' } as const
        return attachUserExpenseReceipt(input.version, stores.draft, () =>
          saveExpenseReceipt(db, tx, subject, id, {
            name: receipt.name,
            mediaType: receipt.mediaType,
            bytes,
          }),
        )
      }
      const payerId =
        input.action === 'submitPersonal' ? input.payerId : (await stores.claim.read())?.payerId
      if (!payerId?.startsWith('organization:')) return { status: 'forbidden' } as const
      const owner = await readResourceOwnerAccess(subject, payerId, scope)
      const access = {
        subject,
        archived: false,
        canManage: owner?.canManage === true,
        organizationMember: owner !== undefined,
      }
      if (input.action === 'submitPersonal')
        return submitUserExpenseDraft(input, access, stores, checkReceipt)
      return manageExpenseClaim(
        {
          ownerId: userId,
          id,
          action: input.action === 'approvePersonal' ? 'approve' : 'reject',
          version: input.version,
        },
        access,
        stores.claim,
        checkReceipt,
      )
    }),
  )
}
