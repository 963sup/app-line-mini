import * as v from 'valibot'
import { announcementContract } from '../../../../contexts/collaboration/repository/contracts/operations/announcement/announcement.contract'

export type Command = v.InferOutput<typeof announcementContract.input>

export async function operateAnnouncement(command: Command, signal?: AbortSignal) {
  const response = await fetch(announcementContract.http.path, {
    method: announcementContract.http.method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    signal,
  })
  // Server failures can carry a framework error envelope outside the operation contract.
  if (response.status >= 500) throw response
  const result = v.parse(announcementContract.output, await response.json())
  if (result.status !== 'ok') throw result
  if (!response.ok) throw response
  return result
}
