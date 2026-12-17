import { tanstackConfig } from '@tanstack/oxfmt-config'
import { defineConfig } from 'oxfmt'

export default defineConfig({
  ...tanstackConfig,
  printWidth: 100,
  sortImports: false,
  ignorePatterns: [
    ...tanstackConfig.ignorePatterns,
    'src/shadcn/components/**',
    'src/shadcn/hooks/**',
    'src/shadcn/lib/**',
    'src/routeTree.gen.ts',
  ],
})
