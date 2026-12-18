import { BadRequestException } from '@nestjs/common';
import { readGovernanceOverlayHeaders } from './governance-overlay.decorator';

describe('readGovernanceOverlayHeaders', () => {
  it('returns undefined without governance headers', () => {
    expect(readGovernanceOverlayHeaders({})).toBeUndefined();
    expect(readGovernanceOverlayHeaders(undefined)).toBeUndefined();
  });

  it('reads both headers', () => {
    expect(
      readGovernanceOverlayHeaders({
        'x-governance-object-id': 'gov-1',
        'x-governance-admin': '@Flomaster',
      }),
    ).toEqual({ objectId: 'gov-1', admin: 'flomaster' });
  });

  it('takes the first value of a repeated header', () => {
    expect(
      readGovernanceOverlayHeaders({ 'x-governance-admin': ['alice', 'bob'] }),
    ).toEqual({
      admin: 'alice',
    });
  });

  it('rejects an invalid admin with 400', () => {
    expect(() =>
      readGovernanceOverlayHeaders({ 'x-governance-admin': 'Not_Valid!' }),
    ).toThrow(BadRequestException);
  });
});
