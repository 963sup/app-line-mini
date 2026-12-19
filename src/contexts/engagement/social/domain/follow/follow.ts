export function canFollowProfile(subject: string, profileId: string) {
  return subject !== profileId
}
