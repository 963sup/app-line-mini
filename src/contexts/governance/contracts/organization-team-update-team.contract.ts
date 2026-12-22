import { isTeamId } from './organization-account-selection.schema.ts'
import * as v from 'valibot'
import {
  notificationSetting,
  renameFields,
  settingsTeamPath,
  teamSettings,
} from './organization-settings.schema.ts'

const target = { ...settingsTeamPath, expectedVersion: renameFields.expectedVersion }
export const updateTeamContract = {
  operationId: 'organization.team.updateTeam',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/orgs/$org/teams/$team_slug', status: 200 },
  input: v.union([
    v.strictObject({ ...target, permission: v.picklist(['pull', 'push', 'admin']) }),
    v.strictObject({ ...target, privacy: v.picklist(['closed', 'secret']) }),
    v.strictObject({ ...target, parent_team_id: v.nullable(v.custom<string>(isTeamId)) }),
    v.strictObject({ ...target, parent_team_slug: v.nullable(settingsTeamPath.team_slug) }),
    v.strictObject({
      ...settingsTeamPath,
      ...renameFields,
      description: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(512))),
      notification_setting: v.optional(notificationSetting),
    }),
  ]),
  output: teamSettings,
} as const
