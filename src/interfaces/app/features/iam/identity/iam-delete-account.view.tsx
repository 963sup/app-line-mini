import { deleteProfile } from '../../../../../contexts/governance/adapters/inbound/functions/iam/profile/delete-profile.functions'
import { Input } from '@/interfaces/shadcn/components/ui/input'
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

export function DeleteAccount({ subject }: { subject: string }) {
  const [open, setOpen] = useState(false)
  const cancel = useRef<HTMLButtonElement>(null)
  const [phrase, setPhrase] = useState('')
  const removal = useMutation({
    retry: false,
    mutationFn: async () => {
      if (phrase !== 'DELETE') return
      const result = await deleteProfile({ data: { confirm: true, expectedSubject: subject } })
      if (result.status !== 'ok') throw result
      await signOutMiniApp()
    },
  })
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!removal.isPending) {
          removal.reset()
          setPhrase('')
          setOpen(next)
        }
      }}
    >
      <AlertDialogTrigger render={<Button variant="outline" />}>
        {m.delete_my_account()}
      </AlertDialogTrigger>
      <AlertDialogContent initialFocus={cancel}>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.delete_my_account()}</AlertDialogTitle>
          <AlertDialogDescription>{m.delete_my_account_detail()}</AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          aria-label={m.delete_my_account_detail()}
          autoComplete="off"
          disabled={removal.isPending}
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
        />
        {removal.isError && <p role="alert">{failureText(removal.error)}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancel} disabled={removal.isPending}>
            {m.cancel()}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={removal.isPending || phrase !== 'DELETE'}
            onClick={() => removal.mutate()}
          >
            {m.delete_my_account()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
