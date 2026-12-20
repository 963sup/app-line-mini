import { createServerFn } from '@tanstack/react-start'
import { isNativeDraft } from '../../../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'

export const renderPng = createServerFn({ method: 'POST' })
  .validator((input: unknown) => {
    if (!isNativeDraft(input)) throw new Error('無效的 Rich Menu 設定')
    return input
  })
  .handler(async ({ data }) => {
    const { renderRichMenuPng } =
      await import('../../../../../../bootstrap/operations/rich-menu/rich-menu-render.server')
    return renderRichMenuPng(data)
  })
