import { zhTW } from 'date-fns/locale'
import { Calendar } from '@/shadcn/components/ui/calendar'

export default function ConversationCalendar({
  selected,
  onSelect,
  scheduled,
}: {
  selected: Date
  onSelect: (date: Date) => void
  scheduled: Date[]
}) {
  return (
    <Calendar
      locale={zhTW}
      mode="single"
      required
      selected={selected}
      onSelect={onSelect}
      modifiers={{ scheduled }}
      modifiersClassNames={{ scheduled: 'underline font-bold' }}
    />
  )
}
