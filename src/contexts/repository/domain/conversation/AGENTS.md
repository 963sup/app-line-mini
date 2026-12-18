<a id="群聊證據"></a>

# Group conversation evidence

- **MUST** Derive pending-confirmation recipients and summary cache validity from the same source version. After inference, recheck policy, version, group binding, and private-message recipients.
- **MUST NOT** Let the persistence layer independently determine pending-confirmation eligibility, reuse invalid summaries, or call the model within a retried transaction.
