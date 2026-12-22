/// <reference lib="es2023.intl" />

// The isolated Oracle type check ignores tsconfig and includes financial amount formatting.
import { defineConfig } from 'vitest/config'

/** @public Vitest Oracle loader entry. */
export default defineConfig({
  test: { include: ['tests/oracles/**/*.oracle.test.ts'] },
})
