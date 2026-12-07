import { validateIpfsGatewayEnv } from './env.validation';

const BASE = { JWT_SECRET: 'secret' };

describe('validateIpfsGatewayEnv', () => {
  it('defaults to no counting, 5 uploads a minute and 100 a day', () => {
    const env = validateIpfsGatewayEnv(BASE);

    expect(env.UPLOAD_RATE_LIMIT_MODE).toBe('off');
    expect(env.UPLOAD_RATE_LIMIT_PER_MINUTE).toBe(5);
    expect(env.UPLOAD_RATE_LIMIT_PER_DAY).toBe(100);
    expect(env.INTERNAL_API_KEY).toBeUndefined();
    expect(env.AUTH_API_BASE_URL).toBe('http://localhost:7100');
  });

  it('coerces limits and treats a blank internal key as unset', () => {
    const env = validateIpfsGatewayEnv({
      ...BASE,
      UPLOAD_RATE_LIMIT_MODE: 'enforce',
      UPLOAD_RATE_LIMIT_PER_MINUTE: '2',
      INTERNAL_API_KEY: '  ',
    });

    expect(env.UPLOAD_RATE_LIMIT_MODE).toBe('enforce');
    expect(env.UPLOAD_RATE_LIMIT_PER_MINUTE).toBe(2);
    expect(env.INTERNAL_API_KEY).toBeUndefined();
  });

  it('rejects a short internal key, an unknown mode and a zero limit', () => {
    expect(() =>
      validateIpfsGatewayEnv({ ...BASE, INTERNAL_API_KEY: 'short' }),
    ).toThrow(/Config validation error/);
    expect(() =>
      validateIpfsGatewayEnv({ ...BASE, UPLOAD_RATE_LIMIT_MODE: 'block' }),
    ).toThrow(/Config validation error/);
    expect(() =>
      validateIpfsGatewayEnv({ ...BASE, UPLOAD_RATE_LIMIT_PER_DAY: '0' }),
    ).toThrow(/Config validation error/);
  });
});
