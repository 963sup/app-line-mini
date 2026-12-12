# Schedule

- **MUST** Verify the same formal appointment using UTC start/end, cross-day spans, replay and concurrent rescheduling.
- **MUST NOT** Establish formal appointments independently from Milestone deadlines, chat confirmation or delivery times.
- **MUST** Maintain one-off appointments for User, User Repository and Organization Repository through named scheduling commands.
- **MUST** Query agendas using Schedule facts and full source read eligibility.
- **MUST NOT** Claim exclusive booking guarantees solely from overlap prechecks.
- **MAY** Define hard conflicts and consistency after booking resources and contention prerequisites are explicit.
- **MUST** Use appointment for UTC start/end and calendar-entry for Tools calendar-day entries and reminders. Verify day precision, cancellation and completion states; formal appointments and calendar-day records have separate entry points and collections. [Model](model.md) · [Ports](ports.md)
