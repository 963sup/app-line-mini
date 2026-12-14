import { createFileRoute, Outlet } from '@tanstack/react-router'

export const Route = createFileRoute('/_mini-app/repositories/$ownerId/$repositoryId/insights')({
  component: Outlet,
})
