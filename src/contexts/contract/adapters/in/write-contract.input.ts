import { resourceFields } from '../../../../integrations/http/operation.ts'
import { validContractItem, type ContractIntent } from '../../domain/contract.ts'

function identifier(value: string) {
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error('無效資源識別')
  return value
}

export function parse(input: unknown): ContractIntent & { repositoryId: string } {
  const { repositoryId, requestId, title, partyA, partyB, terms, documentId, revisionId } =
    resourceFields(input, [
      'repositoryId',
      'requestId',
      'title',
      'partyA',
      'partyB',
      'terms',
      'documentId',
      'revisionId',
    ])
  const rows = input && typeof input === 'object' && 'items' in input ? input.items : [input]
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('至少需要一項履約標的')
  return {
    repositoryId,
    requestId,
    title: title.trim(),
    parties: [partyA.trim(), partyB.trim()],
    terms: terms.trim(),
    evidence: { documentId: identifier(documentId), revisionId: identifier(revisionId) },
    items: rows.map(parseItem),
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
