// Unit tests run apart from the site build (no templates or media needed).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
