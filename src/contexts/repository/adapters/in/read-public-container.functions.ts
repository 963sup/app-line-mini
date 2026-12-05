// feature:new registration repository.read-public-container
import { createServerFn } from '@tanstack/react-start'
import { operationResponse } from "../../../../integrations/http/server-function-middleware.ts"
import { parse } from "./read-public-container.contract-input.ts"
import { perform } from "../../composition/read-public-container.server.ts"
export const run = createServerFn({ method: "GET" })
  .middleware([operationResponse])
  .validator((data: unknown) => parse(data))
  .handler(async ({ data }) => perform(undefined, data))
