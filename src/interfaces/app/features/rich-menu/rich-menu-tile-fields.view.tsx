import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useId } from 'react'
import { icons } from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-artwork.protocol'
import { Input } from '../../../shadcn/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../shadcn/components/ui/card'
import { actionKinds } from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'
import type {
  CompiledMenu,
  Tile,
} from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'

/** Uses the registry control surface for editing; the actual LINE artwork is independent. */
export function RichMenuTileFields({
  tile,
  index,
  edit,
  area,
}: {
  area: CompiledMenu['panels'][number]['bounds']
  tile: Tile
  index: number
  edit: (change: Partial<Tile>) => void
}) {
  const iconOptions = useId()
  const { x, y, width, height } = area
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{m.tile_settings_index({ index: index + 1 })}</CardTitle>
        <CardDescription>
          {m.hotspot()} {width} × {height} px · X {x} / Y {y}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <fieldset className="grid min-w-0 gap-3">
          <legend className="sr-only">{m.tile_index({ index: index + 1 })}</legend>
          <label className="grid gap-1.5 font-medium">
            {m.feature_name()}
            <Input
              value={tile.title}
              maxLength={20}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          <label className="grid gap-1.5 font-medium">
            {m.icon()}
            <Input
              list={iconOptions}
              value={tile.icon}
              maxLength={24}
              onChange={(e) => edit({ icon: e.target.value })}
            />
            <datalist id={iconOptions}>
              {Object.keys(icons).map((icon) => (
                <option key={icon} value={icon} />
              ))}
            </datalist>
          </label>
          <label className="grid gap-1.5 font-medium">
            {m.background_color()}
            <Input
              type="color"
              className="h-9 w-16 cursor-pointer px-1"
              value={tile.color}
              onChange={(e) => edit({ color: e.target.value })}
            />
          </label>
          <label className="grid gap-1.5 font-medium">
            {m.click_action()}{' '}
            <NativeSelect
              className="w-full"
              value={tile.kind}
              onChange={(e) =>
                edit({
                  kind: actionKinds.find((kind) => kind === e.target.value) ?? 'message',
                  value: '',
                })
              }
            >
              <NativeSelectOption value="message">{m.send_message()}</NativeSelectOption>
              <NativeSelectOption value="uri">{m.open_url()}</NativeSelectOption>
              <NativeSelectOption value="alias">{m.switch_rich_menu()}</NativeSelectOption>
            </NativeSelect>
          </label>
          <label className="grid gap-1.5 font-medium">
            {tile.kind === 'uri'
              ? m.https_url()
              : tile.kind === 'alias'
                ? m.menu_alias()
                : m.message_content()}
            <Input value={tile.value} onChange={(e) => edit({ value: e.target.value })} />
          </label>
        </fieldset>
      </CardContent>
    </Card>
  )
}
