// feature:new registration account.manage-teams
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./manage-teams.contract-input.ts"
import { perform } from "../../composition/manage-teams.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
