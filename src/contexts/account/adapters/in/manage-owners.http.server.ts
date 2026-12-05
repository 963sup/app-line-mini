// feature:new registration account.manage-owners
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./manage-owners.contract-input.ts"
import { perform } from "../../composition/manage-owners.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform), {"last-owner":409})
}
