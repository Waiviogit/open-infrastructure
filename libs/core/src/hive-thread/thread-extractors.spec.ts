import {
  extractCryptoTickers,
  extractHashtags,
  extractLinks,
  extractMentions,
  MAX_LINK_BYTES,
} from './thread-extractors';
import { getThreadType, THREAD_TYPE_ECENCY, THREAD_TYPE_LEO } from './thread-accounts';

describe('thread-extractors', () => {
  it('extractHashtags matches #tags and /object/slug', () => {
    const body = 'Hello #hive read /object/abc-12 and #two';
    const tags = extractHashtags(body);
    expect(tags).toContain('hive');
    expect(tags).toContain('abc-12');
    expect(tags).toContain('two');
  });

  it('extractHashtags captures full /object/ slugs with underscores and periods', () => {
    const body = 'x /object/my_object.name y';
    expect(extractHashtags(body)).toContain('my_object.name');
  });

  it('extractMentions strips @', () => {
    expect(extractMentions('Hi @alice.dev and @bob')).toEqual([
      'alice.dev',
      'bob',
    ]);
  });

  it('extractMentions skips names longer than a Hive account', () => {
    expect(extractMentions(`@bob @${'a'.repeat(17)} @${'b'.repeat(3000)}`)).toEqual([
      'bob',
    ]);
  });

  it('extractMentions drops trailing punctuation and lowercases', () => {
    expect(
      extractMentions('Thanks @brujita18. and @holos-lotus., cc @Brujita18 @Alice-'),
    ).toEqual(['brujita18', 'holos-lotus', 'alice']);
  });

  it('extractMentions skips names a Hive account cannot have', () => {
    expect(extractMentions('@ab @foo_bar @1abc @abc.de @bob')).toEqual(['bob']);
  });

  it('extractLinks finds http(s) urls', () => {
    const body = 'see https://example.com/a and http://x.org';
    const urls = extractLinks(body);
    expect(urls).toContain('https://example.com/a');
    expect(urls).toContain('http://x.org');
  });

  it('extractLinks stops at Markdown and HTML around the link', () => {
    const body = [
      '<center>![](https://files.peakd.com/a.jpg)</center>',
      '[site](https://example.com/page).',
      '<a href="https://x.org/q?a=1">x</a>',
      "<img src='https://img.org/b.png'/>",
      '[https://dup.org](https://dup.org)',
      'Read https://example.com/end, then',
    ].join('\n');
    expect(extractLinks(body)).toEqual([
      'https://files.peakd.com/a.jpg',
      'https://example.com/page',
      'https://x.org/q?a=1',
      'https://img.org/b.png',
      'https://dup.org',
      'https://example.com/end',
    ]);
  });

  it('extractLinks keeps balanced parentheses that belong to the url', () => {
    expect(
      extractLinks('[wiki](https://en.wikipedia.org/wiki/Foo_(bar))'),
    ).toEqual(['https://en.wikipedia.org/wiki/Foo_(bar)']);
  });

  it('extractLinks drops links longer than MAX_LINK_BYTES', () => {
    const recap = `https://peakd.com/@user/recap/2026#v1.${'x'.repeat(3000)}`;
    const body = `[Mi hive recap](${recap})\n\nhttps://example.com/ok`;
    expect(extractLinks(body)).toEqual(['https://example.com/ok']);
  });

  it('extractLinks measures the limit in UTF-8 bytes', () => {
    const prefix = 'https://example.com/';
    const fitsInChars = `${prefix}${'ж'.repeat(MAX_LINK_BYTES - prefix.length)}`;
    const fitsInBytes = `${prefix}${'ж'.repeat(Math.floor((MAX_LINK_BYTES - prefix.length) / 2))}`;
    expect(extractLinks(`${fitsInChars} ${fitsInBytes}`)).toEqual([fitsInBytes]);
  });

  it('extractLinks skips a scheme without a host', () => {
    expect(extractLinks('broken (https://) link')).toEqual([]);
  });

  it('extractCryptoTickers uses symbol list only', () => {
    const text = 'Pay $HIVE and $BTC today';
    expect(extractCryptoTickers(text, ['HIVE', 'BTC', 'ETH'])).toEqual([
      'HIVE',
      'BTC',
    ]);
  });

  it('getThreadType maps known parents', () => {
    expect(getThreadType('ecency.waves')).toBe(THREAD_TYPE_ECENCY);
    expect(getThreadType('leothreads')).toBe(THREAD_TYPE_LEO);
    expect(getThreadType('unknown.parent')).toBe(THREAD_TYPE_LEO);
  });
});
