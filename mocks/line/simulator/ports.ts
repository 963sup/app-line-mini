export const basePort = Number(process.env.LINE_TEST_PORT ?? 43217)
if (!Number.isInteger(basePort) || basePort < 1 || basePort > 65533) throw new Error('Invalid LINE_TEST_PORT')
export const appOrigin = 'http://127.0.0.1:' + basePort
export const fixtureOrigin = 'http://127.0.0.1:' + (basePort + 1)
export const builtOrigin = 'http://127.0.0.1:' + (basePort + 2)
