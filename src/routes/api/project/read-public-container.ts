// feature:new registration project.read-public-container
import { createFileRoute } from '@tanstack/react-router'
import { GET } from "../../../contexts/project/adapters/in/read-public-container.http.server.ts"
export const Route = createFileRoute("/api/project/read-public-container")({
  server: { handlers: { GET } },
})
