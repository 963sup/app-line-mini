import { enUS, zhTW } from 'date-fns/locale'
import { getLocale } from '@/interfaces/app/i18n/generated/runtime.js'
import { Calendar } from '@/interfaces/shadcn/components/ui/calendar'

export default function ConversationCalendar({
  selected,
  onSelect,
  scheduled,
}: {
  selected: Date
  onSelect: (date: Date) => void
  scheduled: Array<Date>
}) {
  return (
    <Calendar
      locale={getLocale() === 'en' ? enUS : zhTW}
      mode="single"
      required
      selected={selected}
      onSelect={onSelect}
      modifiers={{ scheduled }}
      modifiersClassNames={{ scheduled: 'underline font-bold' }}
    />
  )
}
