import * as v from 'valibot'
import {
  companyProfile,
  orgPath,
  organizationSettings,
  renameFields,
} from './organization-settings.schema.ts'

const off = v.optional(v.literal(false))
const on = v.optional(v.literal(true))
export const updateOrganizationContract = {
  operationId: 'organization.ownership.updateOrganization',
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/orgs/$org', status: 200 },
  input: v.pipe(
    v.strictObject({
      ...orgPath,
      ...companyProfile.entries,
      billing_email: v.optional(v.never('Billing contacts are private to the finance resource')),
      has_organization_projects: on,
      has_repository_projects: on,
      members_can_create_repositories: off,
      members_can_create_internal_repositories: off,
      members_can_create_private_repositories: off,
      members_can_create_public_repositories: off,
      members_allowed_repository_creation_type: v.optional(v.literal('none')),
      members_can_create_pages: off,
      members_can_create_public_pages: off,
      members_can_create_private_pages: off,
      members_can_fork_private_repositories: v.optional(v.never('Use per-site fork permissions')),
      web_commit_signoff_required: off,
      advanced_security_enabled_for_new_repositories: off,
      dependabot_alerts_enabled_for_new_repositories: off,
      dependabot_security_updates_enabled_for_new_repositories: off,
      dependency_graph_enabled_for_new_repositories: off,
      secret_scanning_enabled_for_new_repositories: off,
      secret_scanning_push_protection_enabled_for_new_repositories: off,
      secret_scanning_push_protection_custom_link_enabled: off,
      secret_scanning_push_protection_custom_link: v.optional(
        v.never('No source-code scanning links'),
      ),
      deploy_keys_enabled_for_repositories: off,
      ...renameFields,
      name: v.optional(renameFields.name),
      default_repository_permission: v.optional(v.picklist(['none', 'read', 'write', 'admin'])),
    }),
    v.check(
      (input) =>
        [
          input.name !== undefined,
          input.default_repository_permission !== undefined,
          Object.keys(v.parse(companyProfile, input)).length > 0,
        ].filter(Boolean).length === 1,
    ),
  ),
  output: organizationSettings,
} as const
