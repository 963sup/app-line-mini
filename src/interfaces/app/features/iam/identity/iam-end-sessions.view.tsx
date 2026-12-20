import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMutation } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../../../shadcn/components/ui/alert-dialog'
import { signOutMiniApp } from './iam-mini-app-session.model'

export function EndSessions() {
  const [open, setOpen] = useState(false)
  const cancel = useRef<HTMLButtonElement>(null)
  const logout = useMutation({ mutationFn: () => signOutMiniApp(true), retry: false })
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!logout.isPending) {
          logout.reset()
          setOpen(next)
        }
      }}
    >
      <AlertDialogTrigger render={<Button variant="outline" />}>
        {m.sign_out_everywhere()}
      </AlertDialogTrigger>
      <AlertDialogContent initialFocus={cancel}>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.end_sessions_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.end_sessions_detail()}</AlertDialogDescription>
        </AlertDialogHeader>
        {logout.isError && <p role="alert">{failureText(logout.error)}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancel} disabled={logout.isPending}>
            {m.cancel()}
          </AlertDialogCancel>
          <Button variant="destructive" disabled={logout.isPending} onClick={() => logout.mutate()}>
            {m.sign_out_everywhere()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
