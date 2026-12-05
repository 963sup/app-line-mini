// feature:new registration project.list-my-projects
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./list-my-projects.contract-input.ts"
import { perform } from "../../composition/list-my-projects.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
