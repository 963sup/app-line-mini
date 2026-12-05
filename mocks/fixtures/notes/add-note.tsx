import { useForm } from '@tanstack/react-form'
import { useState } from 'react'
import { requestStatus } from '@/integrations/http/operation'

export function Page() {
  const [status, setStatus] = useState('')
  const form = useForm({
    defaultValues: { title: '' },
    onSubmit: async ({ value }) => {
      const result = await requestStatus('/api/fixture/add-note', 'POST', value)
      setStatus(result.status)
    },
  })
  return <form onSubmit={event => { event.preventDefault(); void form.handleSubmit() }}>
    <form.Field name="title">{field =>
      <label>標題<input required value={field.state.value} onChange={event => field.handleChange(event.target.value)} /></label>
    }</form.Field>
    <button type="submit">確認送出</button>
    <p role="status">{status}</p>
  </form>
}
