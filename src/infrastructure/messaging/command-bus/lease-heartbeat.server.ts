/** 同時最多一筆續租；停止時只等待進行中的交易，不補送已錯過的心跳。 */
export function leaseHeartbeat(
  interval: number,
  renew: () => Promise<void>,
  onFailure: (error: unknown) => void,
) {
  let renewal: Promise<void> | undefined
  const timer = setInterval(() => {
    if (renewal) return
    renewal = Promise.resolve()
      .then(renew)
      .catch(onFailure)
      .finally(() => {
        renewal = undefined
      })
  }, interval)
  return async () => {
    clearInterval(timer)
    await renewal
  }
}
