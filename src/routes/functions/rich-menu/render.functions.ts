import { isNativeDraft } from '../../../infrastructure/integrations/line/messaging/rich-menu/native-menu'
import { createServerFn } from '@tanstack/react-start'
import { isGrid } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'

export const renderPng = createServerFn({ method: 'POST' })
  .validator((input: unknown) => {
    if (!isGrid(input) && !isNativeDraft(input)) throw new Error('無效的 Rich Menu 設定')
    return input
  })
  .handler(async ({ data }) => {
    const { renderRichMenuPng } =
      await import('../../../bootstrap/operations/rich-menu/rich-menu-render.server')
    return renderRichMenuPng(data)
  })
