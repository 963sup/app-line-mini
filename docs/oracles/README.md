# Oracle Catalog

[Decisions and facts](../../scripts/verify/decisions.json) · [Invariant registry](../../scripts/verify/invariants.json) · [Operation evidence](../../docs/development/operations.md) · Run `pnpm check:strategy --list` for scoped laws and open obligations. A registered law alone never closes an operation.

由測試檔頭生成。修改核准規則後執行 `pnpm docs:oracles`。

## channel

- [endpoint](channel/endpoint.md) · [Oracle](../../tests/oracles/channel/channel-endpoint.oracle.test.ts) · CH-END-01
- [group-binding](channel/group-binding.md) · [Oracle](../../tests/oracles/channel/channel-group-binding.oracle.test.ts) · BIND-01
- [group-recording](channel/group-recording.md) · [Oracle](../../tests/oracles/channel/channel-group-recording.oracle.test.ts) · GROUP-RECORD-01
- [group-work](channel/group-work.md) · [Oracle](../../tests/oracles/channel/channel-group-work.oracle.test.ts) · WORK-GROUP-01
- [private-creation](channel/private-creation.md) · [Oracle](../../tests/oracles/channel/channel-private-creation.oracle.test.ts) · DM-CREATE-01

## gist

- [publication](gist/publication.md) · [Oracle](../../tests/oracles/gist/gist-publication.oracle.test.ts) · GIST-01

## iam

- [identity-removal](iam/identity-removal.md) · [Oracle](../../tests/oracles/iam/iam-identity-removal.oracle.test.ts) · IAM-DELETE-01
- [invitation-management](iam/invitation-management.md) · [Oracle](../../tests/oracles/iam/iam-invitation-management.oracle.test.ts) · IAM-MGT-01
- [invitation-redemption](iam/invitation-redemption.md) · [Oracle](../../tests/oracles/iam/iam-invitation-redemption.oracle.test.ts) · IAM-RED-01, IAM-RED-02, IAM-RED-03, IAM-RED-04, IAM-RED-05, IAM-RED-06, IAM-RED-07
- [invitation](iam/invitation.md) · [Oracle](../../tests/oracles/iam/iam-invitation.oracle.test.ts) · IAM-INV-01, IAM-INV-02, IAM-INV-03
- [line-exchange](iam/line-exchange.md) · [Oracle](../../tests/oracles/iam/iam-line-exchange.oracle.test.ts) · IAM-EXCHANGE-01
- [line-registration](iam/line-registration.md) · [Oracle](../../tests/oracles/iam/iam-line-registration.oracle.test.ts) · IAM-REG-01
- [repository-permission](iam/repository-permission.md) · [Oracle](../../tests/oracles/iam/iam-repository-permission.oracle.test.ts) · IAM-REPO-TEAM-01, IAM-REPO-ACCESS-01
- [session-identity](iam/session-identity.md) · [Oracle](../../tests/oracles/iam/iam-session-identity.oracle.test.ts) · IAM-SESSION-01
- [telegram-proof](iam/telegram-proof.md) · [Oracle](../../tests/oracles/iam/iam-telegram-proof.oracle.test.ts) · TELEGRAM-PROOF-01

## integration

- [access-delivery](integration/access-delivery.md) · [Oracle](../../tests/oracles/integration/integration-access-delivery.oracle.test.ts) · reader, delivery, personal-role, grant-boundary, admission, GRANT-REMOVAL-01
- [conversation](integration/conversation.md) · [Oracle](../../tests/oracles/integration/integration-conversation.oracle.test.ts) · CONV-CHECK-01, CONV-SUMMARY-01, CONV-CANDIDATE-01, CONV-MEDIA-01
- [dispatch](integration/dispatch.md) · [Oracle](../../tests/oracles/integration/integration-dispatch.oracle.test.ts) · MSG-DISPATCH-01
- [google-calendar](integration/google-calendar.md) · [Oracle](../../tests/oracles/integration/integration-google-calendar.oracle.test.ts) · GOOGLE-CALENDAR-01
- [line-command-help](integration/line-command-help.md) · [Oracle](../../tests/oracles/integration/integration-line-command-help.oracle.test.ts) · LINE-HELP-01, LINE-GROUP-01, LINE-GROUP-02, LINE-GROUP-03, LINE-GROUP-04
- [line-events](integration/line-events.md) · [Oracle](../../tests/oracles/integration/integration-line-events.oracle.test.ts) · LINE-EVENT-01
- [line-operations](integration/line-operations.md) · [Oracle](../../tests/oracles/integration/integration-line-operations.oracle.test.ts) · LINE-ACTOR-01
- [transaction-scope](integration/transaction-scope.md) · [Oracle](../../tests/oracles/integration/integration-transaction-scope.oracle.test.ts) · TX-SCOPE-01

## notification

- [notice](notification/notice.md) · [Oracle](../../tests/oracles/notification/notification-notice.oracle.test.ts) · NTF-01
- [private-delivery](notification/private-delivery.md) · [Oracle](../../tests/oracles/notification/notification-private-delivery.oracle.test.ts) · NOTIFY-CONSENT-01
- [repository-watch](notification/repository-watch.md) · [Oracle](../../tests/oracles/notification/notification-repository-watch.oracle.test.ts) · NTF-WATCH-01

## organization

- [address-access](organization/address-access.md) · [Oracle](../../tests/oracles/organization/organization-address-access.oracle.test.ts) · ORG-ADDR-01
- [admission](organization/admission.md) · [Oracle](../../tests/oracles/organization/organization-admission.oracle.test.ts) · IAM-ADMIT-01
- [affiliation](organization/affiliation.md) · [Oracle](../../tests/oracles/organization/organization-affiliation.oracle.test.ts) · IAM-AFF-01
- [directory-entry](organization/directory-entry.md) · [Oracle](../../tests/oracles/organization/organization-directory-entry.oracle.test.ts) · IAM-DIR-01
- [directory-owners](organization/directory-owners.md) · [Oracle](../../tests/oracles/organization/organization-directory-owners.oracle.test.ts) · ORG-DIR-02
- [disclosure](organization/disclosure.md) · [Oracle](../../tests/oracles/organization/organization-disclosure.oracle.test.ts) · ORG-DISCLOSE-01
- [enterprise-membership](organization/enterprise-membership.md) · [Oracle](../../tests/oracles/organization/organization-enterprise-membership.oracle.test.ts) · IAM-ENT-01
- [governance-access](organization/governance-access.md) · [Oracle](../../tests/oracles/organization/organization-governance-access.oracle.test.ts) · ORG-ACCOUNT-01, ORG-ACCOUNT-02
- [governance-state](organization/governance-state.md) · [Oracle](../../tests/oracles/organization/organization-governance-state.oracle.test.ts) · IAM-ROOT-01
- [owner-access](organization/owner-access.md) · [Oracle](../../tests/oracles/organization/organization-owner-access.oracle.test.ts) · IAM-AUTH-01
- [ownership-transition](organization/ownership-transition.md) · [Oracle](../../tests/oracles/organization/organization-ownership-transition.oracle.test.ts) · IAM-ROSTER-01
- [team-membership](organization/team-membership.md) · [Oracle](../../tests/oracles/organization/organization-team-membership.oracle.test.ts) · IAM-MEM-01
- [team-projection](organization/team-projection.md) · [Oracle](../../tests/oracles/organization/organization-team-projection.oracle.test.ts) · ORG-TEAM-03, ORG-TEAM-04
- [team](organization/team.md) · [Oracle](../../tests/oracles/organization/organization-team.oracle.test.ts) · ORG-TEAM-01, ORG-TEAM-02
- [username-management](organization/username-management.md) · [Oracle](../../tests/oracles/organization/organization-username-management.oracle.test.ts) · ORG-NAME-01, ORG-INITIAL-ADDRESS-01

## preference

- [interface-locale](preference/interface-locale.md) · [Oracle](../../tests/oracles/preference/preference-interface-locale.oracle.test.ts) · PREF-LOCALE-01

## project

- [repository-link](project/repository-link.md) · [Oracle](../../tests/oracles/project/project-repository-link.oracle.test.ts) · PRJ-LINK-01
- [revision](project/revision.md) · [Oracle](../../tests/oracles/project/project-revision.oracle.test.ts) · PRJ-REV-01

## recognition

- [achievement](recognition/achievement.md) · [Oracle](../../tests/oracles/recognition/recognition-achievement.oracle.test.ts) · REC-01

## repository

- [actions](repository/actions.md) · [Oracle](../../tests/oracles/repository/repository-actions.oracle.test.ts) · REPO-ACTIONS-01, REPO-ACTIONS-02, REPO-ACTIONS-03, REPO-ACTIONS-04
- [address-number](repository/address-number.md) · [Oracle](../../tests/oracles/repository/repository-address-number.oracle.test.ts) · REPO-NUMBER-01, REPO-REFERENCE-01, REPO-LOCATOR-01, REPO-PATH-01
- [document](repository/document.md) · [Oracle](../../tests/oracles/repository/repository-document.oracle.test.ts) · REPO-DOCUMENT-01, REPO-DOCUMENT-02
- [enterprise-team](repository/enterprise-team.md) · [Oracle](../../tests/oracles/repository/repository-enterprise-team.oracle.test.ts) · REPO-ET-01, REPO-ET-02
- [group-delivery](repository/group-delivery.md) · [Oracle](../../tests/oracles/repository/repository-group-delivery.oracle.test.ts) · REPO-GROUP-01
- [internal-visibility](repository/internal-visibility.md) · [Oracle](../../tests/oracles/repository/repository-internal-visibility.oracle.test.ts) · REPO-VIS-01, REPO-VIS-02, REPO-VIS-03, REPO-VIS-04, REPO-VIS-05
- [issue-classification](repository/issue-classification.md) · [Oracle](../../tests/oracles/repository/repository-issue-classification.oracle.test.ts) · REPO-ISSUE-CLASSIFY-01, REPO-ISSUE-EDIT-01
- [issue-participation](repository/issue-participation.md) · [Oracle](../../tests/oracles/repository/repository-issue-participation.oracle.test.ts) · REPO-ISSUE-ACTORS-01
- [issue-relations](repository/issue-relations.md) · [Oracle](../../tests/oracles/repository/repository-issue-relations.oracle.test.ts) · REPO-GRAPH-01
- [order](repository/order.md) · [Oracle](../../tests/oracles/repository/repository-order.oracle.test.ts) · REPO-ORDER-01, REPO-COMMUNITY-01, REPO-FORK-PAGE-01
- [organization-map](repository/organization-map.md) · [Oracle](../../tests/oracles/repository/repository-organization-map.oracle.test.ts) · ORG-MAP-01
- [owner-projection](repository/owner-projection.md) · [Oracle](../../tests/oracles/repository/repository-owner-projection.oracle.test.ts) · REPO-OWNER-PROJECTION-01, ORG-MEMBERSHIP-01, REPO-PROJECTION-01
- [publication-identity](repository/publication-identity.md) · [Oracle](../../tests/oracles/repository/repository-publication-identity.oracle.test.ts) · REPO-PUBLICATION-IDENTITY-01
- [publication](repository/publication.md) · [Oracle](../../tests/oracles/repository/repository-publication.oracle.test.ts) · REPO-PUBLICATION-01, REPO-TRANSFER-01
- [relations](repository/relations.md) · [Oracle](../../tests/oracles/repository/repository-relations.oracle.test.ts) · REPO-RELATION-01
- [settings](repository/settings.md) · [Oracle](../../tests/oracles/repository/repository-settings.oracle.test.ts) · REPO-SETTINGS-01
- [status-projection](repository/status-projection.md) · [Oracle](../../tests/oracles/repository/repository-status-projection.oracle.test.ts) · REPO-STATUS-PROJECTION-01
- [team-grants](repository/team-grants.md) · [Oracle](../../tests/oracles/repository/repository-team-grants.oracle.test.ts) · REPO-TEAM-01

## resource

- [budget](resource/budget.md) · [Oracle](../../tests/oracles/resource/resource-budget.oracle.test.ts) · RES-BUD-01
- [daily-spend](resource/daily-spend.md) · [Oracle](../../tests/oracles/resource/resource-daily-spend.oracle.test.ts) · RES-CAP-01
- [expense-claim](resource/expense-claim.md) · [Oracle](../../tests/oracles/resource/resource-expense-claim.oracle.test.ts) · RES-EXP-01
- [extraction](resource/extraction.md) · [Oracle](../../tests/oracles/resource/resource-extraction.oracle.test.ts) · RES-EXT-01
- [file-publication](resource/file-publication.md) · [Oracle](../../tests/oracles/resource/resource-file-publication.oracle.test.ts) · RES-PUB-01
- [file-read](resource/file-read.md) · [Oracle](../../tests/oracles/resource/resource-file-read.oracle.test.ts) · RES-READ-01
- [file-revision](resource/file-revision.md) · [Oracle](../../tests/oracles/resource/resource-file-revision.oracle.test.ts) · RES-REV-01
- [knowledge](resource/knowledge.md) · [Oracle](../../tests/oracles/resource/resource-knowledge.oracle.test.ts) · RES-KNOW-01
- [points](resource/points.md) · [Oracle](../../tests/oracles/resource/resource-points.oracle.test.ts) · RES-PTS-01
- [receipt](resource/receipt.md) · [Oracle](../../tests/oracles/resource/resource-receipt.oracle.test.ts) · RES-RCP-01
- [reference](resource/reference.md) · [Oracle](../../tests/oracles/resource/resource-reference.oracle.test.ts) · RES-REF-01

## social

- [bookmark](social/bookmark.md) · [Oracle](../../tests/oracles/social/social-bookmark.oracle.test.ts) · SPN-01
- [follow](social/follow.md) · [Oracle](../../tests/oracles/social/social-follow.oracle.test.ts) · SOC-01
- [profile-edit](social/profile-edit.md) · [Oracle](../../tests/oracles/social/social-profile-edit.oracle.test.ts) · SOCIAL-PROFILE-01

## workforce

- [calendar-cache](workforce/calendar-cache.md) · [Oracle](../../tests/oracles/workforce/workforce-calendar-cache.oracle.test.ts) · HUMAN-CALENDAR-CACHE-01
- [calendar](workforce/calendar.md) · [Oracle](../../tests/oracles/workforce/workforce-calendar.oracle.test.ts) · HUMAN-CALENDAR-01
- [geofence](workforce/geofence.md) · [Oracle](../../tests/oracles/workforce/workforce-geofence.oracle.test.ts) · SITE-FENCE-01, ATT-LOC-01
- [leave](workforce/leave.md) · [Oracle](../../tests/oracles/workforce/workforce-leave.oracle.test.ts) · WFL-01
- [movement](workforce/movement.md) · [Oracle](../../tests/oracles/workforce/workforce-movement.oracle.test.ts) · ATT-MOVE-01
- [organization-time](workforce/organization-time.md) · [Oracle](../../tests/oracles/workforce/workforce-organization-time.oracle.test.ts) · HUMAN-ORG-01
- [participation-interval](workforce/participation-interval.md) · [Oracle](../../tests/oracles/workforce/workforce-participation-interval.oracle.test.ts) · HUMAN-INTERVAL-01, HUMAN-INTERVAL-02
- [schedule](workforce/schedule.md) · [Oracle](../../tests/oracles/workforce/workforce-schedule.oracle.test.ts) · HUMAN-SCHEDULE-01
- [time-interval](workforce/time-interval.md) · [Oracle](../../tests/oracles/workforce/workforce-time-interval.oracle.test.ts) · HUMAN-TIME-01
- [working-time](workforce/working-time.md) · [Oracle](../../tests/oracles/workforce/workforce-working-time.oracle.test.ts) · HUMAN-WORK-01
