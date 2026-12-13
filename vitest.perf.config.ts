import { defineConfig } from 'vitest/config'
import base from './vitest.config.ts'

// NFR-1: timing checks run on their own, without coverage instrumentation, so the numbers are real.
export default defineConfig({
  ...base,
  test: { ...base.test, include: ['src/**/*.perf.ts'], coverage: { enabled: false } },
})
