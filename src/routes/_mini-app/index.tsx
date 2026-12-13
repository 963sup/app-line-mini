import { createFileRoute } from '@tanstack/react-router'

// The parent resolves the destination after LIFF and session initialization, before mounting the shell.
export const Route = createFileRoute('/_mini-app/')({ component: () => null })
