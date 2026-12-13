import { createFileRoute } from '@tanstack/react-router'

// The authenticated parent resolves the application entry only after LIFF and session initialization.
export const Route = createFileRoute('/_mini-app/')({ component: () => null })
