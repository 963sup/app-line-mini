/** @publicHttpRoute /api/repository/manage */
import { repositoryAddress } from '../../../../../contexts/repository/contracts/client.ts'
import { coordinates } from '../../../../../infrastructure/integrations/google-maps/coordinates.ts'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { jsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { organizationScope } from '../../../../../contexts/account/contracts/client.ts'
import {
  deleteRepository,
  renameRepository,
  setRepositoryArchived,
  setRepositoryAddress,
  setRepositoryDescription,
} from '../../../../../bootstrap/operations/repository/repository/manage-repository.server.ts'

export function POST({ request }: { request: Request }) {
  return jsonEndpoint(
    request,
    (value) => {
      const { action, id } = resourceFields(value, ['action', 'id'])
      const target = { id, ...organizationScope(value) }
      if (action === 'delete' || action === 'archive' || action === 'unarchive')
        return { action, target } as const
      if (action === 'set-description') {
        const description =
          value && typeof value === 'object' && 'description' in value
            ? value.description
            : undefined
        if (description !== null && (typeof description !== 'string' || description.length > 512))
          throw new Error('描述最多 512 字元')
        return { action, target, description: description?.trim() || null } as const
      }
      if (action === 'set-address') {
        const address = repositoryAddress(
          value && typeof value === 'object' && 'address' in value ? value.address : undefined,
        )
        const radius =
          value && typeof value === 'object' && 'addressRadiusMeters' in value
            ? value.addressRadiusMeters
            : null
        const center =
          value && typeof value === 'object' && 'addressCenter' in value
            ? value.addressCenter
            : address
        if (
          radius !== null &&
          (typeof radius !== 'number' ||
            !Number.isSafeInteger(radius) ||
            radius <= 0 ||
            !address ||
            typeof center !== 'string' ||
            center.length > 512 ||
            !coordinates(center))
        )
          throw new Error('物理圍籬需要有效的中心座標及大於 0 的整數半徑')
        return {
          action,
          target,
          address,
          addressRadiusMeters: radius,
          addressCenter: radius !== null && typeof center === 'string' ? center.trim() : null,
        } as const
      }
      if (action !== 'rename') throw new Error('無效的資源操作')
      return { action, target, ...resourceFields(value, ['name']) } as const
    },
    (input) =>
      withPrincipal(request, input, (actor, command) => {
        switch (command.action) {
          case 'delete':
            return deleteRepository(actor, command.target)
          case 'archive':
            return setRepositoryArchived(actor, command.target, true)
          case 'unarchive':
            return setRepositoryArchived(actor, command.target, false)
          case 'set-description':
            return setRepositoryDescription(actor, {
              ...command.target,
              description: command.description,
            })
          case 'set-address':
            return setRepositoryAddress(actor, {
              ...command.target,
              address: command.address,
              addressRadiusMeters: command.addressRadiusMeters,
              addressCenter: command.addressCenter,
            })
          case 'rename':
            return renameRepository(actor, { ...command.target, name: command.name })
        }
      }),
  )
}
