import { spawn, type SpawnOptions } from 'node:child_process'

export function run(command: string, args: string[], options: SpawnOptions = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', ...options })
    child.once('error', reject)
    child.once('close', (code, signal) => {
      if (code === 0) resolve()
      else {
        console.error(command, ...args.slice(0, 2), signal ?? code)
        reject(signal ?? code)
      }
    })
  })
}

export async function runTogether(jobs: Promise<void>[]) {
  // Reap both children before leaving the phase, including when either job fails.
  const results = await Promise.allSettled(jobs)
  const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason] : []))
  for (const error of errors.slice(1)) console.error(error)
  if (errors.length) throw errors[0]
}
