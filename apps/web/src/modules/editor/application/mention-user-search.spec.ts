import { matchMentionUserQuery, mentionText } from './mention-user-search';

describe('matchMentionUserQuery', () => {
  it('captures the account query after @', () => {
    expect(matchMentionUserQuery('thanks @grampo')).toEqual({
      leadOffset: 7,
      matchingString: 'grampo',
      replaceableString: '@grampo',
    });
  });

  it('opens on a bare @ with an empty query', () => {
    expect(matchMentionUserQuery('@')?.matchingString).toBe('');
  });

  it('opens after an opening parenthesis', () => {
    expect(matchMentionUserQuery('(cc @al')?.matchingString).toBe('al');
  });

  it('accepts dots, dashes and digits of Hive account names', () => {
    expect(matchMentionUserQuery('@waivio.app-1')?.matchingString).toBe('waivio.app-1');
  });

  it('ignores @ inside a word (emails)', () => {
    expect(matchMentionUserQuery('me@site')).toBeNull();
  });

  it('closes after a space', () => {
    expect(matchMentionUserQuery('@grampo ')).toBeNull();
  });

  it('closes on characters outside the account grammar', () => {
    expect(matchMentionUserQuery('@gram_po')).toBeNull();
  });

  it('closes once the query is longer than any account name', () => {
    expect(matchMentionUserQuery(`@${'a'.repeat(16)}`)?.matchingString).toBe('a'.repeat(16));
    expect(matchMentionUserQuery(`@${'a'.repeat(17)}`)).toBeNull();
  });
});

describe('mentionText', () => {
  it('is a plain @account mention followed by a space', () => {
    expect(mentionText('grampo')).toBe('@grampo ');
  });
});
