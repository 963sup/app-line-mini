// feature:new registration repository.list-issues
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./list-issues.contract-input.ts"
import { perform } from "../../composition/list-issues.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
