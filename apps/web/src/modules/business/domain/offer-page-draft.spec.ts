import {
  normalizeOfferPageTags,
  offerPageDraftForMode,
  resolveOfferPageDraft,
  validateOfferPageDraft,
} from './offer-page-draft';

describe('offer page draft', () => {
  it('prefills a new page from the offer basics when the draft has none', () => {
    expect(resolveOfferPageDraft({ name: 'X Sync', description: 'Keeps objects fresh', tags: ['x'] })).toEqual({
      mode: 'new',
      name: 'X Sync',
      description: 'Keeps objects fresh',
      agentDescription: '',
      price: '',
      tags: ['x'],
    });
  });

  it('reads a saved choice and ignores malformed values', () => {
    expect(resolveOfferPageDraft({ page: { mode: 'existing', objectId: 'abc-x' } })).toEqual({
      mode: 'existing',
      objectId: 'abc-x',
    });
    expect(resolveOfferPageDraft({ page: { mode: 'none' } })).toEqual({ mode: 'none' });
    expect(resolveOfferPageDraft({ page: { mode: 'new', name: 7, tags: ['a', 1] } })).toEqual({
      mode: 'new',
      name: '',
      description: '',
      agentDescription: '',
      price: '',
      tags: ['a'],
    });
  });

  it('switches mode', () => {
    expect(offerPageDraftForMode('existing', {})).toEqual({ mode: 'existing', objectId: '' });
    expect(offerPageDraftForMode('new', { name: 'N' })).toMatchObject({ mode: 'new', name: 'N' });
  });

  it('validates each mode', () => {
    expect(validateOfferPageDraft({ mode: 'none' })).toEqual([]);
    expect(validateOfferPageDraft({ mode: 'existing', objectId: ' ' })).toEqual(['page_object_required']);
    expect(
      validateOfferPageDraft({ mode: 'new', name: ' ', description: '', agentDescription: '', price: '', tags: [] }),
    ).toEqual(['page_name_required']);
    expect(
      validateOfferPageDraft({
        mode: 'new',
        name: 'N',
        description: '',
        agentDescription: '',
        price: 'x'.repeat(65),
        tags: [],
      }),
    ).toEqual(['page_too_long']);
  });

  it('dedupes tags case-insensitively and drops empty or long ones', () => {
    expect(normalizeOfferPageTags([' hive ', 'Hive', '', 'x'.repeat(65), 'account'])).toEqual(['hive', 'account']);
  });
});
