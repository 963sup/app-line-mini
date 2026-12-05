import { execute, type OwnerCommand } from '../application/commands/manage-owners.ts'
import { parse } from '../adapters/in/manage-owners.input.ts'
import { platformOwnership } from '../adapters/out/manage-owners.server.ts'

type Actor = { subject: string }
type AccountTarget = { accountId: string; expectedVersion: number }

async function runAccountCommand({ subject }: Actor, input: OwnerCommand) {
  let command
  try {
    command = parse(input)
  } catch {
    return { status: 'invalid' } as const
  }
  return execute(subject, command, await platformOwnership())
}

export function createAccount(
  actor: Actor,
  input: { accountId: string; name?: string; organizationId?: string },
) {
  return runAccountCommand(actor, { ...input, action: 'create' })
}

export function renameAccount(actor: Actor, input: AccountTarget & { name: string }) {
  return runAccountCommand(actor, { ...input, action: 'rename' })
}

export function deleteAccount(actor: Actor, input: AccountTarget) {
  return runAccountCommand(actor, { ...input, action: 'delete' })
}

export async function perform(actor: Actor, input: OwnerCommand) {
  switch (input.action) {
    case 'create':
      return createAccount(actor, input)
    case 'rename':
      return renameAccount(actor, input)
    case 'delete':
      return deleteAccount(actor, input)
    default:
      return execute(actor.subject, input, await platformOwnership())
  }
}
