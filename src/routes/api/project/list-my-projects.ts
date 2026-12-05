// feature:new registration project.list-my-projects
import { createFileRoute } from '@tanstack/react-router'
import { POST } from "../../../contexts/project/adapters/in/list-my-projects.http.server.ts"
export const Route = createFileRoute("/api/project/list-my-projects")({
  server: { handlers: { POST } },
})
