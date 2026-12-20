/** Both attendance commands and the active-session view invalidate the same viewer key. */
export const activeParticipationKey = (subject: string) =>
  ['repository.activity.readOwnActive', subject] as const
