// feature:new registration account.read-account
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./read-account.contract-input.ts"
import { perform } from "../../composition/read-account.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform))
}
