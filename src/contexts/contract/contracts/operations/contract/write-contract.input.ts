import { resourceFields } from '../../../../../core/resource/input.ts'
import { validContractItem } from '../../../domain/contract-item/contract-item.ts'
import { type ContractWriteIntent } from '../../../domain/contract/contract.ts'

function identifier(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error('無效資源識別')
  return value
}

export function parseWriteContractInput(
  input: unknown,
): ContractWriteIntent & { repositoryId: string } {
  const { repositoryId, requestId, fileId, revisionId } = resourceFields(input, [
    'repositoryId',
    'requestId',
    'fileId',
    'revisionId',
  ])
  const rows = input && typeof input === 'object' && 'items' in input ? input.items : [input]
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('至少需要一項履約標的')
  const common = {
    repositoryId,
    requestId,
    evidence: { fileId: identifier(fileId), revisionId: identifier(revisionId) },
    items: rows.map(parseItem),
  }
  if (input && typeof input === 'object' && 'contractId' in input) {
    const { contractId } = resourceFields(input, ['contractId'])
    const version = Reflect.get(input, 'expectedVersion')
    if (!Number.isSafeInteger(version) || version < 1) throw new Error('無效合約版本')
    return { ...common, contractId: identifier(contractId), expectedVersion: version }
  }
  const { title, partyA, partyB, terms } = resourceFields(input, [
    'title',
    'partyA',
    'partyB',
    'terms',
  ])
  return {
    ...common,
    title: title.trim(),
    parties: [partyA.trim(), partyB.trim()],
    terms: terms.trim(),
  }
}

function parseItem(input: unknown) {
  const fields = resourceFields(input, [
    'name',
    'quantity',
    'unit',
    'priceMinor',
    'currency',
    'delivery',
    'acceptance',
  ])
  const quantity = fields.quantity.trim()
  const priceMinor = Number(fields.priceMinor)
  const currency = fields.currency.trim().toUpperCase()
  if (!/^\d{1,15}$/.test(fields.priceMinor)) throw new Error('價金須使用最小貨幣單位的非負整數')
  const item = {
    name: fields.name.trim(),
    unit: fields.unit.trim(),
    quantity,
    priceMinor,
    currency,
    delivery: fields.delivery.trim(),
    acceptance: fields.acceptance.trim(),
  }
  if (!validContractItem(item)) throw new Error('無效的履約標的、數量、價金或貨幣')
  return item
}
