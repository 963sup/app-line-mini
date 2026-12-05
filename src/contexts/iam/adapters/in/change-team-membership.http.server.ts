// feature:new registration iam.change-team-membership
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./change-team-membership.contract-input.ts"
import { perform } from "../../composition/change-team-membership.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
