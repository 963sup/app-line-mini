// feature:new registration repository.read-public-container
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./read-public-container.contract-input.ts"
import { perform } from "../../composition/read-public-container.server.ts"
export function GET({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => perform(undefined, data))
}
