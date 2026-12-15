import { useMutation } from '@tanstack/react-query'
import type { InterfaceLocale, InterfaceLocaleCommand } from '@/contexts/account/contracts/client'
import { chooseLocale } from '@/app/i18n/locale'

/** Persist a verified account's explicit preference before changing the browser locale. */
export function useInterfaceLocale(subject: string) {
  return useMutation({
    mutationFn: async (locale: InterfaceLocale) => {
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'set-interface-locale',
          expectedSubject: subject,
          locale,
        } satisfies InterfaceLocaleCommand),
      })
      if (!response.ok) throw response
      return locale
    },
    onSuccess: async (locale) => {
      const { firebaseAuth } =
        await import('../../../../infrastructure/integrations/firebase/client/auth/auth.browser')
      if (firebaseAuth().currentUser?.uid === subject) await chooseLocale(locale)
    },
  })
}
