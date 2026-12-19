<a id="身分綁定"></a>

# Identity binding

- **MUST** Check repeated binding of the same external identity.
- **MUST** Require proof from the signed private LINE account, the configured bot's matching private chat and a return code confirmed by the initiating account. Keep challenges short-lived and single-use. Check both directions and resolve competing owners transactionally.
- **MUST NOT** Turn a chat mapping into a resource grant, sign-in credential or notification consent. Bind Telegram consent to the current link generation. Remove the reverse record during account deletion.
