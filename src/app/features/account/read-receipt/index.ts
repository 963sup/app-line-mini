import type { DiscussionAnnouncementReadInput } from '../../../../contexts/communication/notification/contracts/operations/read-receipt/discussion-announcement-read.contract'
import { run } from '../../../../routes/functions/iam/read-receipt/discussion-announcement-read.functions'

/** Read or mark the viewer's receipt for one version of a discussion announcement. */
export async function discussionAnnouncementReceipt(data: DiscussionAnnouncementReadInput) {
  const result = await run({ data })
  if (result.status !== 'ok') throw result
  return result.read
}
