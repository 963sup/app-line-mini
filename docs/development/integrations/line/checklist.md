# LINE acceptance checklist

Select applicable checks, record evidence and disclose gaps. Use the smallest sufficient verification layer.

| Area                | Acceptance evidence                                                            |
| ------------------- | ------------------------------------------------------------------------------ |
| Context and trigger | 1:1/group distinction, supported event and action, mention rules               |
| Source operation    | Named owner, actual actor and target, rejection leaves no rejected effect      |
| Flex / Quick Reply  | Valid payload, supported action, destination and safe content                  |
| Rich Menu           | Tap area, URI, alias, target Channel and readback after authorized publication |
| Application entry   | Correct ID and endpoint hint, destination, initialization and login recovery   |
| Identity            | Verified audience, Provider mapping, no conflicting UID merge                  |
| Privacy             | Current recipient eligibility; no unauthorized group disclosure                |
| Reliability         | Applicable deduplication, replay, unknown outcome and retry isolation          |
| Oracle              | Applicable maintained laws, independent evidence and gap checks                |
| Simulator           | Relevant event, payload and wiring checks                                      |
| Device / deployment | Actual window, navigation, login, receipt and target Channel where relevant    |

See [existing device and deployment gaps](README.md#verification-gaps), [local development](README.md#本機開發) and [general acceptance checks](../../checklists.md). Simulator and mutation evidence do not establish real LINE delivery or device behavior. Publishing requires separate authorization.
