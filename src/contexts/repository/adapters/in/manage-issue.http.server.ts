// feature:new registration repository.manage-issue
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./manage-issue.contract-input.ts"
import { perform } from "../../composition/manage-issue.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
