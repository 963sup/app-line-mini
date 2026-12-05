import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import type { OperationResult } from '@/integrations/http/operation'

const features = tableFeatures({})
const helper = createColumnHelper<typeof features, { title: string }>()
const columns = helper.columns([helper.accessor('title', { header: '標題', cell: context => context.getValue() })])

export function Page({ result }: { result: OperationResult }) {
  const data = Array.isArray(result.items) ? result.items.filter(
    (item): item is { title: string } => !!item && typeof item === 'object' && 'title' in item && typeof item.title === 'string',
  ) : []
  const table = useTable({ features, columns, data })
  return <table>
    <caption>我的記事</caption>
    <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>
      {group.headers.map(header => <th key={header.id}><table.FlexRender header={header} /></th>)}
    </tr>)}</thead>
    <tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>
      {row.getAllCells().map(cell => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}
    </tr>)}{data.length === 0 && <tr><td>尚無資料</td></tr>}</tbody>
  </table>
}
