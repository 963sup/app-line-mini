import type { Principal } from '../../../../core/identity/principal.ts'
import { randomUUID } from 'node:crypto'
import { manageGists } from '../../../../contexts/collaboration/gist/contracts/application.ts'
import type { GistCommand } from '../../../../contexts/collaboration/gist/contracts/operations/gists/gists.input.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreGistLibrary } from '../../../../infrastructure/persistence/gist/firestore/gists.server.ts'

/** 以已驗證的帳戶及交易 Adapter 執行 Gist 操作。 */
export function gistsForActor({ subject }: Principal, command: GistCommand, db = adminFirestore()) {
  return manageGists(subject, command, firestoreGistLibrary(db), randomUUID, Date.now)
}
