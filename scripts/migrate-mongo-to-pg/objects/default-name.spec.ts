import {
  buildDefaultNameUpdateId,
  dumpHasOwnName,
  pickDefaultName,
} from './default-name';

const FIELD_OID = { $oid: '5c9b5f8a2f1e4b0012345678' };

describe('pickDefaultName', () => {
  it('returns the trimmed default name', () => {
    expect(pickDefaultName({ default_name: '  Orient Spa ' })).toBe('Orient Spa');
  });

  it('returns null when default_name is missing or blank', () => {
    expect(pickDefaultName({})).toBeNull();
    expect(pickDefaultName({ default_name: '   ' })).toBeNull();
  });
});

describe('dumpHasOwnName', () => {
  it('is false without fields', () => {
    expect(dumpHasOwnName(undefined)).toBe(false);
    expect(dumpHasOwnName([])).toBe(false);
  });

  it('is true when a name field with id and body exists', () => {
    expect(
      dumpHasOwnName([{ name: 'name', body: 'Orient Spa', _id: FIELD_OID, locale: 'en-US' }]),
    ).toBe(true);
  });

  it('ignores name fields that would not migrate as a non-blank name', () => {
    expect(dumpHasOwnName([{ name: 'name', body: '  ', _id: FIELD_OID }])).toBe(false);
    expect(dumpHasOwnName([{ name: 'name', body: 'Orient Spa' }])).toBe(false);
  });

  it('ignores other fields', () => {
    expect(
      dumpHasOwnName([{ name: 'title', body: 'Orient Spa', _id: FIELD_OID }]),
    ).toBe(false);
  });
});

describe('buildDefaultNameUpdateId', () => {
  it('is deterministic per object', () => {
    expect(buildDefaultNameUpdateId('bxd-spa--nail-creations')).toBe(
      'legacy_default_name_bxd-spa--nail-creations',
    );
  });
});
