// feature:new registration repository.read-public-container
import { createFileRoute } from '@tanstack/react-router'
import { GET } from "../../../contexts/repository/adapters/in/read-public-container.http.server.ts"
export const Route = createFileRoute("/api/repository/read-public-container")({
  server: { handlers: { GET } },
})
