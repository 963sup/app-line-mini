// feature:new registration iam.change-owner-eligibility
import { jsonEndpoint } from "../../../../integrations/http/operation.ts"
import { parse } from "./change-owner-eligibility.contract-input.ts"
import { perform } from "../../composition/change-owner-eligibility.server.ts"
import { withPrincipal } from "../../../../composition/auth.server.ts"
export function POST({ request }: { request: Request }) {
  return jsonEndpoint(request, parse, data => withPrincipal(request, data, perform), {"last-owner":409})
}
