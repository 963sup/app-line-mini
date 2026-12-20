# Designing LINE interactions

Use these design dimensions for new or changed commands; they are not a mandatory runtime pipeline or a new command engine.

| Decision                 | Record or resolve                                                   |
| ------------------------ | ------------------------------------------------------------------- |
| Business operation       | Named source Command or Query and owner                             |
| Chat context             | 1:1, group, or application; supported contexts only                 |
| Trigger                  | Text, mention, Postback, URI, or UI action                          |
| Actor and Resource       | Verified identity, actual target and scope                          |
| Input                    | Required parameters, validation and missing-input behavior          |
| Authorization and Policy | Source eligibility and business rules                               |
| Presentation             | Text, Flex, Quick Reply or application UI                           |
| Application entry        | Select from [SPEC](spec.md#application-entries) when opening a page |
| State and outcome        | Success, rejection, conflict, cancellation or unknown as applicable |
| Delivery                 | Recipient, Reply/Push or eligible Service Message, privacy          |
| Replay and recovery      | Event/request identity, reread and retry contract                   |

Trace the incoming event through the adapter to the source operation, then render the observed outcome. A Flex button can carry a Message, Postback or URI action; it is not itself a command handler. A URI may lead to a later confirmation rather than an immediate write.

For participation, follow the [existing group interaction](../../../design/line/group-binding-and-capabilities.md) and [source authority](../../../architecture/adr/0002-line-operation-authority.md). A group mention can lead to a location confirmation; only the source operation can commit attendance. Denial must not produce a success result. Do not activate group Postback or change attendance policy through this guide.

Use [POLICIES](policies.md), [ORACLES](oracles.md) for behavioral changes and [CHECKLIST](checklist.md) for applicable completion evidence.
