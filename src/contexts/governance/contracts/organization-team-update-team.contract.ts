import * as v from 'valibot'
import {
  notificationSetting,
  renameFields,
  settingsTeamPath,
  teamSettings,
} from './organization-settings.schema.ts'

export const updateTeamContract = {
  operationId: 'organization.team.updateTeam',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/orgs/$org/teams/$team_slug', status: 200 },
  input: v.strictObject({
    ...settingsTeamPath,
    ...renameFields,
    description: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(512))),
    notification_setting: v.optional(notificationSetting),
  }),
  output: teamSettings,
} as const
