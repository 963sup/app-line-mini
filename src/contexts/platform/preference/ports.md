# Preference contracts

The IAM profile transport keeps account.profile.setInterfaceLocale. [Command](../application/preference-set-interface-locale.service.ts) accepts the authenticated subject and an injected write function. Deny mismatch before storage. Propagate not-found and commit failure.

[Firestore](../../../infrastructure/persistence/iam/firestore/iam-profile.server.ts) reads users/{uid} in the transaction and updates only interfaceLocale. No root collection transfer. Repeated selection avoids an update. Session and message renderers consume the private value only for the resolved account.
