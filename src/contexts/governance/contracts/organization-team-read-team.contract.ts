import * as v from 'valibot'
import { settingsTeamPath, teamSettings } from './organization-settings.schema.ts'

export const readTeamContract = {
  operationId: 'organization.team.readTeam',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/teams/$team_slug', status: 200 },
  input: v.strictObject({ ...settingsTeamPath }),
  output: teamSettings,
} as const
