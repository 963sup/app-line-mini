import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useId } from 'react'
import { icons } from '../../../infrastructure/integrations/line/messaging/rich-menu/artwork'
import { Input } from '../../../shadcn/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../shadcn/components/ui/card'
import {
  actionKinds,
  bounds,
  type Tile,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'

/** Uses the registry control surface for editing; the actual LINE artwork is independent. */
export function RichMenuTileFields({
  tile,
  index,
  edit,
  area,
}: {
  area?: ReturnType<typeof bounds>
  tile: Tile
  index: number
  edit: (change: Partial<Tile>) => void
}) {
  const iconOptions = useId()
  const { x, y, width, height } = area ?? bounds(index)
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>第 {index + 1} 格設定</CardTitle>
        <CardDescription>
          熱區 {width} × {height} px · X {x} / Y {y}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <fieldset className="grid min-w-0 gap-3">
          <legend className="sr-only">第 {index + 1} 格</legend>
          <label className="grid gap-1.5 font-medium">
            功能名稱
            <Input
              value={tile.title}
              maxLength={20}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          <label className="grid gap-1.5 font-medium">
            圖示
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
            底色
            <Input
              type="color"
              className="h-9 w-16 cursor-pointer px-1"
              value={tile.color}
              onChange={(e) => edit({ color: e.target.value })}
            />
          </label>
          <label className="grid gap-1.5 font-medium">
            點擊動作{' '}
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
              <NativeSelectOption value="message">傳送訊息</NativeSelectOption>
              <NativeSelectOption value="uri">開啟網址</NativeSelectOption>
              <NativeSelectOption value="alias">切換 Rich Menu</NativeSelectOption>
            </NativeSelect>
          </label>
          <label className="grid gap-1.5 font-medium">
            {tile.kind === 'uri' ? 'HTTPS 網址' : tile.kind === 'alias' ? '選單 Alias' : '訊息內容'}
            <Input value={tile.value} onChange={(e) => edit({ value: e.target.value })} />
          </label>
        </fieldset>
      </CardContent>
    </Card>
  )
}
