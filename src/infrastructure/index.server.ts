/** Server provider capabilities; no Browser SDK or automatic service startup. */
export * as cwa from './integrations/cwa/forecast.server.ts'
export * as firebaseAdmin from './integrations/firebase-admin/index.server.ts'
export * as googleMaps from './integrations/google-maps/index.server.ts'
export * as line from './integrations/line/index.server.ts'
export * as openai from './integrations/openai/index.server.ts'
export * as telegram from './integrations/telegram/index.server.ts'

/** Shared Firestore handles and scopes for server composition. Native execution stays private. */
export { adminFirestore } from './integrations/firebase-admin/firestore/firestore.server.ts'
export {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from './integrations/firebase-admin/firestore/transaction-scope.server.ts'
export {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from './integrations/firebase-admin/firestore/unit-of-work.server.ts'
