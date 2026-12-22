import { updateLocaleContract } from '../../../../../contexts/governance/contracts/iam-profile-update-locale.contract'
import { patchJson } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { getLocale } from '@/interfaces/app/i18n/generated/runtime.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import { useMutation } from '@tanstack/react-query'
import { isInterfaceLocale } from '../../../../../contexts/platform/contracts/preference-client.api'
import type {
  InterfaceLocale,
  InterfaceLocaleCommand,
} from '../../../../../contexts/platform/contracts/preference-client.api'
import { chooseLocale } from '@/interfaces/app/i18n/i18n-locale.model'

/**
 * Keep the mutation mounted for the account session, including while the menu is closed.
 * Apply a saved preference only if the same account is still signed in.
 */
export function useInterfaceLocaleMenu(subject: string) {
  const change = useMutation({
    mutationFn: async (locale: InterfaceLocale) => {
      await patchJson(updateLocaleContract.http.path, {
        action: 'set-interface-locale',
        expectedSubject: subject,
        locale,
      } satisfies InterfaceLocaleCommand)
      return locale
    },
    onSuccess: async (locale) => {
      const { firebaseAuth } =
        await import('../../../../../infrastructure/integrations/firebase/client/auth/firebase-auth.browser')
      if (firebaseAuth().currentUser?.uid === subject) await chooseLocale(locale)
    },
  })
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{m.language()}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        {change.isError && <p role="alert">{failureText(change.error)}</p>}
        <DropdownMenuRadioGroup
          value={getLocale()}
          onValueChange={(value) => {
            if (!change.isPending && isInterfaceLocale(value)) change.mutate(value)
          }}
        >
          <DropdownMenuRadioItem
            value="zh-TW"
            data-operation-id="account.profile.setInterfaceLocale"
            disabled={change.isPending}
          >
            {m.language_zh()}
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem
            value="en"
            data-operation-id="account.profile.setInterfaceLocale"
            disabled={change.isPending}
          >
            {m.language_en()}
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}
