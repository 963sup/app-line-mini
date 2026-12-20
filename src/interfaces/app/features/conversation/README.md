# Conversation Feature

[Current architecture · Responsibilities and verification matrix](../../../../../docs/development/architecture.md#職責與驗收矩陣)

Notifications uses `ConversationReviews` for human review. In Tools, `ConversationTools` reads confirmed items and digest subscriptions. Home and Feed share the read-only timeline through `conversationToolsKey` without mounting write forms. `ChatImport` parses LINE TXT on device and supports filtering and virtual scrolling across the full preview.

Cross-Feature receipt selection and rereads are wired through Tools Workflow slots and callbacks. Group binding on Settings pages uses Interaction Feature.

[Pure query key](conversation-query-keys.model.ts) · [Import page](conversation/conversation-chat-import.view.tsx) · [Public entry point](conversation-public.entry.ts) · [Confirmed work Workflow](../../workflows/confirmed-work/confirmed-work-workspace.view.tsx) · [Content charter](../../../../../docs/domain/repository.model.md#scope)
