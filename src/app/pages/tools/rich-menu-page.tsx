import { RichMenuEditor } from '../../features/rich-menu'

export function RichMenuPage({ backLink }: { backLink: import('react').ReactNode }) {
  return (
    <section className="mx-auto grid max-w-5xl gap-4 py-4">
      {backLink}
      <RichMenuEditor />
    </section>
  )
}
