import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { LogOut } from 'lucide-react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMutation } from '@tanstack/react-query'
import { signOutMiniApp } from './iam-mini-app-session.model'
import { DropdownMenuItem } from '../../../../shadcn/components/ui/dropdown-menu'

export function SignOutButton({ menu = false }: { menu?: boolean } = {}) {
  const logout = useMutation({ mutationFn: () => signOutMiniApp() })
  return (
    <>
      {menu ? (
        <DropdownMenuItem
          closeOnClick={false}
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut aria-hidden="true" /> {m.sign_out_menu()}
        </DropdownMenuItem>
      ) : (
        <Button
          type="button"
          className="mx-2 my-1 rounded-md px-2 py-1 text-sm hover:bg-sidebar-accent"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          {m.sign_out()}
        </Button>
      )}
      {logout.isError && <p role="alert">{failureText(logout.error)}</p>}
    </>
  )
}
