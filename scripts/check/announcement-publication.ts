import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firebaseServerEnvironment } from '../../src/infrastructure/integrations/firebase-admin/environment.server.ts'
import { backfillPublications } from '../../src/infrastructure/persistence/repository/firestore/publication-backfill.server.ts'

const [project, mode, ...rest] = process.argv.slice(2)
if (
  !project ||
  project !== firebaseServerEnvironment().projectId ||
  rest.length ||
  (mode && mode !== '--write')
)
  throw Error('Specify configured Firebase project ID and optionally --write')
const db = adminFirestore()
try {
  const report = await backfillPublications(db, mode === '--write')
  console.log({ project, ...report })
  if (report.missing > report.updated) process.exitCode = 1
} finally {
  await db.terminate()
}
