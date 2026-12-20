import { useState } from 'react'
import { Button } from '../../../src/interfaces/shadcn/components/ui/button'
import { browserMockIdentities, completeMockLogin } from './line-init-mock.mock'

export default function MockLogin() {
  const identities = browserMockIdentities()
  const [subject, select] = useState<string>(identities[0].subject)
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        completeMockLogin(subject)
      }}
    >
      <label>
        本機模擬的 LINE 使用者
        <select value={subject} onChange={(event) => select(event.target.value)}>
          {identities.map((user) => (
            <option key={user.subject} value={user.subject}>
              {user.name}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit">使用 LINE 登入</Button>
    </form>
  )
}
