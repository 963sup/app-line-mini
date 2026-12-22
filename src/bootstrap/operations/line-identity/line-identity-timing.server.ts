/** Only fixed stage names and durations may leave the identity boundary. */
type Stage =
  | 'line_verify'
  | 'firestore_binding'
  | 'account_and_mint'
  | 'line_destination'
  | 'line_profile'
  | 'firestore_registration'
  | 'firebase_user'
  | 'line_reply'
export async function measure<T>(phase: Stage, work: () => Promise<T>) {
  const start = performance.now()
  try {
    return await work()
  } finally {
    console.info('iam.timing', phase + ';dur=' + (performance.now() - start).toFixed(1))
  }
}
