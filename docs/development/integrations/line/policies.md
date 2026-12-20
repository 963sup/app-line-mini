# LINE interaction policies

These are integration selection guidelines and trust boundaries, not new domain policies. Source Contexts retain authority; see [ADR-0002](../../../architecture/adr/0002-line-operation-authority.md).

| Need                              | Preferred mechanism                                                   |
| --------------------------------- | --------------------------------------------------------------------- |
| Persistent official-account entry | Rich Menu                                                             |
| Structured chat content           | Flex Message                                                          |
| Few choices                       | Quick Reply                                                           |
| Structured intent                 | Postback on a supported surface and implemented handler               |
| User text input                   | Message Action                                                        |
| Open a destination                | URI Action; choose an entry using [SPEC](spec.md#application-entries) |
| Immediate event response          | Reply                                                                 |
| Asynchronous result               | Push or eligible Service Message                                      |
| Sensitive result                  | Authorized private delivery; do not expose it in a group              |

## Trust boundaries

- Verify Webhook signatures and token audience at their respective boundaries. Group ID, bot presence, Postback data, menu selection and entry hints are not actor or authorization evidence.
- Resolve actual Actor and Resource and call the named source operation; do not duplicate domain decisions in message builders or adapters.
- Keep group collection consent, group membership and delivery eligibility distinct. Follow the [group message policy](../../../design/line/group-message-policy.md).
- A URI launch or message acceptance does not establish business success or read status. Report committed outcomes and distinguish rejection and unknown delivery. Preserve the existing recipient and retry-key contract.
- Use only supported platform actions and scopes; a candidate capability does not authorize enabling it.
