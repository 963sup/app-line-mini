import type { manageAudience } from '@line/bot-sdk'

/** Official audience group management and binary upload contracts; no audience data is collected or uploaded by this module. */
export type AudienceProtocol = Pick<
  manageAudience.ManageAudienceClient,
  | 'addAudienceToAudienceGroup'
  | 'createAudienceGroup'
  | 'createClickBasedAudienceGroup'
  | 'createImpBasedAudienceGroup'
  | 'deleteAudienceGroup'
  | 'getAudienceData'
  | 'getAudienceGroups'
  | 'getSharedAudienceData'
  | 'getSharedAudienceGroups'
  | 'updateAudienceGroupDescription'
>

export type AudienceUploadProtocol = Pick<
  manageAudience.ManageAudienceBlobClient,
  'addUserIdsToAudience' | 'createAudienceForUploadingUserIds'
>
