import {
  isSpecialHostLanding,
  resolveObjectMobileCenterLayout,
} from './object-mobile-layout';

describe('resolveObjectMobileCenterLayout', () => {
  it('maps standard Details view to standardView', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'details',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('standardView');
  });

  it('maps standard Details edit to standardEdit', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'details',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('standardEdit');
  });

  it('keeps the center under the rail on signed offer Details view (commitments, sign panel)', () => {
    for (const objectTypeKey of ['signed_offer', 'signed_request']) {
      expect(
        resolveObjectMobileCenterLayout({
          objectTypeKey,
          activePrimarySegment: 'details',
          hasPath: false,
          isEditMode: false,
        }),
      ).toBe('detailsWithCenter');
      expect(
        resolveObjectMobileCenterLayout({
          objectTypeKey,
          activePrimarySegment: 'details',
          hasPath: false,
          isEditMode: true,
        }),
      ).toBe('standardEdit');
    }
  });

  it('maps standard Social tab to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'social',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('centerOnly');
  });

  it('maps standard nested path to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'details',
        hasPath: true,
        isEditMode: false,
      }),
    ).toBe('centerOnly');
  });

  it('maps special list view to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'list',
        activePrimarySegment: 'list',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('centerOnly');
  });

  it('maps special list edit to specialEdit', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'list',
        activePrimarySegment: 'list',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('specialEdit');
  });

  it('maps special widget edit to specialEdit', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'widget',
        activePrimarySegment: 'widget',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('specialEdit');
  });

  it('maps special page edit to specialEdit', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'page',
        activePrimarySegment: 'page',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('specialEdit');
  });

  it('maps special page view to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'page',
        activePrimarySegment: '',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('centerOnly');
  });

  it('maps special edit on Social to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'list',
        activePrimarySegment: 'social',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('centerOnly');
  });

  it('maps person Details view to standardView', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'person',
        activePrimarySegment: 'details',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('standardView');
  });

  it('maps standard Gallery tab in edit to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'gallery',
        hasPath: false,
        isEditMode: true,
      }),
    ).toBe('centerOnly');
  });

  it('maps standard path in edit to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'restaurant',
        activePrimarySegment: 'details',
        hasPath: true,
        isEditMode: true,
      }),
    ).toBe('centerOnly');
  });

  it('maps widget view to centerOnly', () => {
    expect(
      resolveObjectMobileCenterLayout({
        objectTypeKey: 'widget',
        activePrimarySegment: 'widget',
        hasPath: false,
        isEditMode: false,
      }),
    ).toBe('centerOnly');
  });

  it.each([
    ['html', 'html'],
    ['newsfeed', ''],
  ] as const)(
    'maps %s host edit to specialEdit',
    (objectTypeKey, activePrimarySegment) => {
      expect(
        resolveObjectMobileCenterLayout({
          objectTypeKey,
          activePrimarySegment,
          hasPath: false,
          isEditMode: true,
        }),
      ).toBe('specialEdit');
    },
  );
});

describe('isSpecialHostLanding', () => {
  it('detects list host landing', () => {
    expect(isSpecialHostLanding('list', 'list')).toBe(true);
    expect(isSpecialHostLanding('list', 'social')).toBe(false);
  });

  it('detects html host landing on the HTML tab', () => {
    expect(isSpecialHostLanding('html', 'html')).toBe(true);
    expect(isSpecialHostLanding('html', '')).toBe(false);
    expect(isSpecialHostLanding('html', 'social')).toBe(false);
  });

  it('detects page and legal_document host landing on their tabs', () => {
    expect(isSpecialHostLanding('page', 'page')).toBe(true);
    expect(isSpecialHostLanding('page', '')).toBe(false);
    expect(isSpecialHostLanding('page', 'social')).toBe(false);
    expect(isSpecialHostLanding('legal_document', 'document')).toBe(true);
  });

  it('detects other non-Details host landing on empty segment', () => {
    expect(isSpecialHostLanding('skill', '')).toBe(true);
    expect(isSpecialHostLanding('skill', 'social')).toBe(false);
  });
});
