/**
 * @jest-environment node
 */
jest.mock('server-only', () => ({}));

const mockEnv: { INTERNAL_API_KEY?: string } = {};
jest.mock('@/config/env', () => ({ env: mockEnv }));

import { queryApiServiceHeaders } from './query-api-service-headers.server';

describe('queryApiServiceHeaders', () => {
  afterEach(() => {
    delete mockEnv.INTERNAL_API_KEY;
  });

  it('sends the internal key as x-api-key when it is set', () => {
    mockEnv.INTERNAL_API_KEY = 'k'.repeat(40);

    expect(queryApiServiceHeaders()).toEqual({ 'x-api-key': 'k'.repeat(40) });
  });

  it('sends nothing when the key is unset', () => {
    expect(queryApiServiceHeaders()).toEqual({});
  });
});
