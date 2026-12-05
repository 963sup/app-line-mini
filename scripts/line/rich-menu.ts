import { readCatalog } from '../generate/feature-plan.ts'
import { featureMenu } from '../../src/integrations/line/messaging/rich-menu/rich-menu.ts'
import { manageRichMenu } from '../../src/integrations/line/messaging/rich-menu/manage-menu.server.ts'
import { required, miniAppUrl } from '../../src/integrations/line/config.server.ts'

await manageRichMenu(process.argv.slice(2), (preview) => {
  const selected = readCatalog().filter((d) => d.richMenu && (preview || d.productionEnabled))
  if (!selected.length) return null
  const base =
    preview && !process.env.VITE_LIFF_ID
      ? 'http://127.0.0.1:5173'
      : miniAppUrl(required('VITE_LIFF_ID'))
  return featureMenu(
    selected.map((d) => ({
      title: d.title,
      uri: base + (d.page === '/' ? '' : d.page),
    })),
  )
})
