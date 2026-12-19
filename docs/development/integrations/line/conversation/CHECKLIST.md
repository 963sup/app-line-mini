# Conversation Checklist

<a id="部署與排程"></a>

### Deployment and scheduling

Deployment requires a valid `CRON_SECRET`, LINE push permissions, the corresponding linked LINE account, and OpenAI configuration. Deploy the existing Firestore indexes and TTL settings. The protected `GET /api/internal/retry-repository-events` endpoint uses `Authorization: Bearer <CRON_SECRET>`. Daily digest windows close at 03:00 UTC. Vercel Hobby temporarily uses the daily schedule `0 3 * * *` (triggered between 11:00 and 11:59 Taipei time). Once the plan supports higher frequencies, change the `vercel.json` file’s `schedule` back to `*/15 * * * *` to resume delivery and retries every 15 minutes. Each run processes up to 60 due periods and 20 LINE deliveries. Unprocessed periods retain their original cursors and can resume through the same scheduling endpoint within the period. Cron HTTP 200 indicates that the scan returned. Check `lineDeliveries.state` for that time slot and look for `accepted` to verify LINE acceptance. Neither account passwords nor query strings authorize this operation. Verify deployment and actual reachability of LINE friends separately.

> Historical procedure only. These test runners were removed. Preserve the scenarios below for isolated verification and record missing coverage.

```text
LIVE_CONVERSATION_AI=1 pnpm firebase:exec "pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g '每日群組摘要'"
```
