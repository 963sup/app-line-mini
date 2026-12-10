export function leaseHeartbeat(
  interval: number,
  renew: () => Promise<void>,
  onFailure: (error: unknown) => void,
) {
  let renewal = Promise.resolve()
  const timer = setInterval(() => {
    renewal = renewal.then(renew).catch(onFailure)
  }, interval)
  return async () => {
    clearInterval(timer)
    await renewal
  }
}
