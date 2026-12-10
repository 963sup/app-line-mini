import { useState } from 'react'
import { Button } from '../../../src/shadcn/components/ui/button'
import { mockIdentities } from '../../config/mock-values'
import { completeMockLogin } from './init-mock'

export default function MockLogin() {
  const [subject, select] = useState<string>(mockIdentities[0].subject)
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
          {mockIdentities.map((user) => (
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
