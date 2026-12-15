/** Browser-safe provider capabilities; keep lazy feature boundaries on narrow imports. */
export * as firebase from './integrations/firebase/index.browser.ts'
export * as googleMaps from './integrations/google-maps/interactive-map.browser.ts'
export * as line from './integrations/line/index.ts'

/** Firestore live collections for views that already load the observation runtime. */
export { firestoreCollection } from './integrations/firebase/client/firestore/collection.browser.ts'
export { firebaseFirestore } from './integrations/firebase/client/firestore/firestore.browser.ts'
export { useObservedCollection } from './integrations/firebase/client/firestore/use-observed-collection.browser.ts'
