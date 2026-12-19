# Workforce · model

以使用者維護全域有效場次。結束移動須同時核對兩端、世代與旅程。保留原觀察，申請人不得自行核准。區間採半開毫秒，未結束不計長度。

驗證情境包括過期世代、跨庫雙簽、重複請假、逆序時間、審核失敗後不得部分成立。

### Minimal Human Model

This section corresponds to [Human Operations](../resource/ports.md#人力操作). See [Current Operations](../resource/README.md#spec-現行操作) for existing check-in and check-out. Participation and Leave cannot establish wages, approved hours or a schedule.

| Behavior                  | Inputs and Preconditions                                      | After Success                                                                                          | Rejection Scenarios                                                              |
| ------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| StartMovement, StartBreak | Self, operation, interval kind, trusted operation time        | Record start time                                                                                      | Time moving backwards, same-kind interval unfinished                             |
| EndMovement, EndBreak     | Self, same operation, started same-kind interval              | Preserve start/end times; may start again                                                              | Not started, mismatched kind, already ended                                      |
| CorrectParticipation      | Self, correction start/end, reason, optional original session | Preserve original observation and correction evidence; standalone correction if entire session missing | Reversed interval, future time, blank reason, impersonation of another's session |
| RequestLeave              | Self, start and end times                                     | Create pending application                                                                             | Empty interval, reversed interval, invalid time                                  |
| ApproveLeave, RejectLeave | Authorized reviewer, pending identifier                       | Store decision maker and time                                                                          | Unauthorized, repeated disposition                                               |
| CancelLeave               | Applicant and pending identifier                              | Preserve cancellation fact                                                                             | Not applicant or already closed                                                  |

- **MUST** execute using source-confirmed self and scope. Trusted side verifies identifiers and times, using Unix milliseconds.
- **MUST** retain original check-in and check-out evidence. Corrections do not fabricate real-time location, republish original events, or automatically rewrite financial outcomes.
- **MUST NOT** treat leave as check-out or infer completed shift reassignment from approval.
- **MUST** preserve original state on rejection. In production wiring, operations, immutable facts, and retry receipts must commit together.

<a id="spec-第一版操作政策"></a>

<a id="第一版操作政策"></a>

#### First-version Operation Policies

- **MUST** pair movement and breaks separately, allowing overlaps and interleaved ends. Check-out is not blocked by unfinished intervals and does not fill missing end times. Intervals belong to the person and operation and can be used without a check-in session.
- **MUST** have applicants submit their own attendance correction and leave in organization repositories. Only another person currently eligible to manage may approve or reject. Applicants may withdraw only their own pending applications.
- **MUST** retain applicant, content, decision maker, and time for closed applications. Approved attendance correction appears as an independent correction record; unapproved applications do not count as valid corrections.
- **MUST** allow detail reads only by the person and current organization repository managers. Isolate by current Owner generation after transfer; archival prevents new mutations.

<a id="spec-資訊清冊與固定引用"></a>

<a id="資訊清冊與固定引用"></a>
