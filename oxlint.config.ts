import { tanstackConfig } from '@tanstack/oxlint-config'
import { defineConfig } from 'oxlint'

export default defineConfig({
  ...tanstackConfig,
  // This vendored CommonJS package has its own manifest and lockfile.
  ignorePatterns: [...tanstackConfig.ignorePatterns, '.agents/skills/playwright-skill/**'],
  plugins: [...(tanstackConfig.plugins ?? []), 'oxc'],
  categories: { ...tanstackConfig.categories, correctness: 'warn' },
  options: { ...tanstackConfig.options, typeAware: true },
})
