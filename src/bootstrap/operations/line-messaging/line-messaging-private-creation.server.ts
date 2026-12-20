import {
  creationSubmitter,
  privateCreation,
} from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { CreationInput } from '../../../contexts/communication/contracts/channel-public.api.ts'
import { creationSession } from '../../../contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts'
import {
  createdTeamExists,
  creationOwners,
} from '../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { verifyRuntimeBotDestination } from '../../../infrastructure/integrations/line/messaging/line-runtime-client.server.ts'
import { principalForLineAccount } from '../account/account-principal.server.ts'
import { platformTeams } from '../account/account-teams.server.ts'
import {
  listMyAccountsForActor,
  manageOwnersForActor,
  manageTeamsForActor,
} from '../account/account-public.server.ts'
import { resolveResourceWriteOwner } from '../iam/iam-resource-owner-access.server.ts'
import { createProjectForActor } from '../project/project-public.server.ts'
import { createRepository } from '../repository/repository-public.server.ts'

export async function handlePrivateCreation(request: {
  bot: string
  user: string
  event: string
  time: number
  input: CreationInput
}) {
  const { bot, user } = request
  await verifyRuntimeBotDestination(bot)
  const actor = await principalForLineAccount(user)
  if (!actor) return
  const { subject } = actor
  const db = adminFirestore()
  return privateCreation(
    { ...request, subject },
    {
      now: Date.now,
      uuid: () => crypto.randomUUID(),
      linked: async () => (await principalForLineAccount(user))?.subject === subject,
      owners: async (kind) =>
        creationOwners(
          subject,
          kind,
          () => listMyAccountsForActor(actor, {}),
          resolveResourceWriteOwner,
          await platformTeams(),
        ),
      read: () =>
        readFirestoreSnapshot(db, (scope) => creationSession(scope, bot, user, subject).read()),
      change: (decide) =>
        firestoreUnitOfWork(db).run(async (scope) => {
          const store = creationSession(scope, bot, user, subject)
          const decision = decide(await store.read())
          if (decision.save) store.save(decision.save)
          return decision
        }),
      create: creationSubmitter(subject, {
        organization: (input) => manageOwnersForActor(actor, input),
        team: (input) => manageTeamsForActor(actor, input),
        teamExists: async (accountId, teamId, name) =>
          createdTeamExists(await platformTeams(), subject, accountId, teamId, name),
        project: (input) => createProjectForActor(actor, input),
        repository: (input) => createRepository(actor, input),
      }),
    },
  )
}
