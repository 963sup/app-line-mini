// feature:new registration account.list-my-accounts
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./list-my-accounts.contract-input.ts"
import { perform } from "../../composition/list-my-accounts.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
