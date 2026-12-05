// feature:new registration repository.manage-access
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./manage-access.contract-input.ts"
import { perform } from "../../composition/manage-access.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
