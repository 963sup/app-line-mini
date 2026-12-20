import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { randomUUID } from 'node:crypto'
import { manageGists } from '../../../../contexts/collaboration/contracts/gist-application.api.ts'
import type { GistCommand } from '../../../../contexts/collaboration/contracts/gist-gists-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreGistLibrary } from '../../../../contexts/collaboration/adapters/outbound/persistence/gist/firestore/gist-gists.server.ts'

/** 以已驗證的帳戶及交易 Adapter 執行 Gist 操作。 */
export function gistsForActor({ subject }: Principal, command: GistCommand, db = adminFirestore()) {
  return manageGists(subject, command, firestoreGistLibrary(db), randomUUID, Date.now)
}
