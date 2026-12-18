import { isPermanentDbError } from './permanent-db-error';

const withCode = (code: unknown) => Object.assign(new Error('pg'), { code });

describe('isPermanentDbError', () => {
  it.each(['54000', '22P02', '23505', '23503'])('is true for data errors (%s)', (code) => {
    expect(isPermanentDbError(withCode(code))).toBe(true);
  });

  it.each(['08006', '57P01', '53300', '40001', '42P01', 'ECONNRESET', 'ETIMEDOUT'])(
    'is false for connection, resource, retryable and other errors (%s)',
    (code) => {
      expect(isPermanentDbError(withCode(code))).toBe(false);
    },
  );

  it('is false without a string code', () => {
    expect(isPermanentDbError(new Error('rpc down'))).toBe(false);
    expect(isPermanentDbError(withCode(54000))).toBe(false);
    expect(isPermanentDbError(null)).toBe(false);
    expect(isPermanentDbError('54000')).toBe(false);
  });
});
