import { activityDedupCheckBodySchema } from './messaging.schema';

const ORIGINAL_CREATED_AT_UNIX = 1_796_818_989;

describe('activityDedupCheckBodySchema source platform', () => {
  it.each(['instagram', 'linkedin', 'reddit'])('accepts %s', (platform) => {
    expect(
      activityDedupCheckBodySchema.safeParse({
        source: { platform, id: 'abc123' },
        original_created_at_unix: ORIGINAL_CREATED_AT_UNIX,
      }).success,
    ).toBe(true);
  });

  it('rejects an unknown platform', () => {
    expect(
      activityDedupCheckBodySchema.safeParse({
        source: { platform: 'myspace', id: '1' },
        original_created_at_unix: ORIGINAL_CREATED_AT_UNIX,
      }).success,
    ).toBe(false);
  });
});
