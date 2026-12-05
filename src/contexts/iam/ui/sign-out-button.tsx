import { failureText } from '../../../integrations/http/failure-text'
import { useMutation } from '@tanstack/react-query'
import { signOutMiniApp } from '../../../composition/mini-app-access'

export function SignOutButton() {
  const logout = useMutation({ mutationFn: signOutMiniApp })
  return (
    <>
      <button
        type="button"
        className="mx-2 my-1 rounded-md px-2 py-1 text-sm hover:bg-sidebar-accent"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        登出
      </button>
      {logout.isError && <p role="alert">{failureText(logout.error)}</p>}
    </>
  )
}
