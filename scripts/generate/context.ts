import { initializeContext, initStrategy } from './initialize-context.ts'

const args = process.argv.slice(2)
if (args.length !== 1)
  throw new Error('用法：pnpm context:new <context> 或 pnpm context:new --strategy')
if (args[0] === '--strategy') initStrategy()
else initializeContext(args[0])
