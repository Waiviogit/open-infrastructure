import '@testing-library/jest-dom';
import { TextDecoder, TextEncoder } from 'node:util';

// jest-environment-jsdom does not expose the WHATWG encoding globals that browsers and Node have.
// `@opden-data-layer/core` builds a `TextEncoder` at module load, so jsdom specs importing it need them.
if (typeof globalThis.TextEncoder === 'undefined') {
  Object.assign(globalThis, { TextEncoder, TextDecoder });
}

// `cacheLife` / `cacheTag` throw outside a Next.js runtime with `cacheComponents`. Unit tests run
// `'use cache'` functions as plain async functions, so these become no-ops; specs that assert on
// them mock `next/cache` themselves.
jest.mock('next/cache', () => ({
  ...jest.requireActual('next/cache'),
  cacheLife: jest.fn(),
  cacheTag: jest.fn(),
}));
