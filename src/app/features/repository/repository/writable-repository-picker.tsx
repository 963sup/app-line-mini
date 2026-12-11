import { Field, FieldError, FieldLabel } from '@/shadcn/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useRepositoryList } from './repository-directory'

export function useWritableRepositories(subject: string, ownerId: string) {
  const directory = useRepositoryList(subject, ownerId)
  const repositories = directory.data?.canCreate
    ? directory.data.repositories.filter((repository) => !repository.archived)
    : []
  return {
    repositories,
    isPending: directory.isPending,
    errorMessage: directory.isError ? failureText(directory.error) : undefined,
  }
}

export function WritableRepositoryPicker({
  directory,
  id,
  value,
  onChange,
  onBlur,
  validationError,
}: {
  directory: ReturnType<typeof useWritableRepositories>
  id: string
  value: string
  onChange: (repositoryId: string) => void
  onBlur?: () => void
  validationError?: string
}) {
  const { repositories, isPending, errorMessage } = directory
  const errorId = id + '-selection-error'
  return (
    <Field data-invalid={validationError !== undefined}>
      <FieldLabel htmlFor={id}>目標儲存庫</FieldLabel>
      <NativeSelect
        id={id}
        value={repositories.some((repository) => repository.id === value) ? value : ''}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        required
        disabled={!repositories.length}
        aria-invalid={validationError !== undefined}
        aria-describedby={validationError === undefined ? undefined : errorId}
      >
        <NativeSelectOption value="">選擇儲存庫</NativeSelectOption>
        {repositories.map((repository) => (
          <NativeSelectOption key={repository.id} value={repository.id}>
            {repository.name}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {validationError !== undefined && <FieldError id={errorId}>{validationError}</FieldError>}
      {errorMessage !== undefined ? (
        <FieldError>{errorMessage}</FieldError>
      ) : isPending ? (
        <p role="status">載入儲存庫…</p>
      ) : !repositories.length ? (
        <p>此帳戶沒有可用的儲存庫。</p>
      ) : null}
    </Field>
  )
}
