import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'

/** Submit a rate or explicit manual mode. The owner supplies the current budget version. */
export function CheckoutRateForm({
  disabled,
  onSave,
}: {
  disabled: boolean
  onSave: (rate: { points: number; intervalMinutes: number } | null) => void
}) {
  const [manual, setManual] = useState(false)

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        onSave(
          manual
            ? null
            : {
                points: Number(fields.get('amount')),
                intervalMinutes: Number(fields.get('minutes')),
              },
        )
      }}
    >
      <fieldset className="grid gap-3" disabled={disabled}>
        <label className="grid gap-1">
          {m.checkout_rate()}
          <NativeSelect
            value={manual ? 'manual' : 'estimate'}
            onChange={(e) => setManual(e.target.value === 'manual')}
          >
            <NativeSelectOption value="estimate">{m.checkout_calculate()}</NativeSelectOption>
            <NativeSelectOption value="manual">{m.checkout_manual()}</NativeSelectOption>
          </NativeSelect>
        </label>
        {!manual && (
          <label className="grid gap-1">
            {m.checkout_minutes()}
            <Input
              type="number"
              name="minutes"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              step={1}
              required
            />
          </label>
        )}
        <p className="text-sm text-muted-foreground">{m.checkout_rate_hint()}</p>
        {!manual && (
          <label className="grid gap-1">
            {m.checkout_interval_points()}
            <Input
              name="amount"
              type="number"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              step={1}
              required
            />
          </label>
        )}

        <Button type="submit">{m.checkout_rate()}</Button>
      </fieldset>
    </form>
  )
}
