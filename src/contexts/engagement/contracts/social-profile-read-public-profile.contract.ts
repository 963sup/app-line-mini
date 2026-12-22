import * as v from 'valibot'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)

const status = v.object({
  message: v.string(),
  emoji: v.string(),
  busy: v.boolean(),
  organizationId: v.nullable(v.string()),
  expiresAt: v.nullable(v.number()),
})
const profileFields = {
  id: v.string(),
  displayName: v.string(),
  organizations: v.optional(v.array(v.string())),
  publicEmail: v.optional(v.string()),
  blog: v.optional(v.string()),
  twitterUsername: v.optional(v.string()),
  hireable: v.optional(v.boolean()),
  bio: v.optional(v.string()),
  company: v.optional(v.string()),
  location: v.optional(v.string()),
  avatarUrl: v.optional(v.string()),
  status: v.optional(status),
}

export const readPublicProfileContract = {
  operationId: 'account.profile.readPublic',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    profileId: resourceFieldSchema,
    tab: v.optional(v.picklist(['following', 'followers'])),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      profile: v.object(profileFields),
      following: v.boolean(),
      followingCount: v.optional(v.number()),
      followersCount: v.optional(v.number()),
      people: v.array(v.object({ ...profileFields, viewerFollows: v.boolean() })),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
