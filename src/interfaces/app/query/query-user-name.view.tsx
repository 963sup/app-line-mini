import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

export const UserNameContext = createContext<((id: string) => ReactNode) | null>(null)
export function UserName({ id }: { id?: string | null }) {
  const render = useContext(UserNameContext)
  return id && render ? render(id) : m.unknown()
}
