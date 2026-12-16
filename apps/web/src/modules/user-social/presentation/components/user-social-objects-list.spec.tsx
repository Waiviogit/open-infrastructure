/**
 * @jest-environment jsdom
 */
import { act, render, screen } from '@testing-library/react';

import type {
  PaginatedFollowingObjectsView,
  SocialProjectedObjectView,
} from '@/modules/user-social/application/dto/user-social.dto';

import { UserSocialObjectsList } from './user-social-objects-list';

jest.mock('@/i18n/providers/i18n-provider', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

jest.mock('@/shared/presentation', () => ({
  useInfiniteScroll: jest.requireActual('@/shared/presentation/hooks/use-infinite-scroll')
    .useInfiniteScroll,
  useSyncedPaginatedList: jest.requireActual(
    '@/shared/presentation/hooks/use-synced-paginated-list',
  ).useSyncedPaginatedList,
}));

jest.mock('./user-social-object-row', () => ({
  UserSocialObjectRow: ({ object }: { object: { object_id: string } }) => (
    <li data-testid="row">{object.object_id}</li>
  ),
}));

jest.mock('./user-social-objects-sort', () => ({
  UserSocialObjectsSort: () => null,
}));

type IntersectionObserverCallback = (entries: IntersectionObserverEntry[]) => void;

let observerCallback: IntersectionObserverCallback | null = null;

function row(objectId: string): SocialProjectedObjectView {
  return { object_id: objectId, isCurrentFollowing: false } as SocialProjectedObjectView;
}

function page(ids: string[], hasMore: boolean): PaginatedFollowingObjectsView {
  return { items: ids.map(row), total: 5, hasMore };
}

async function scrollToEnd() {
  await act(async () => {
    observerCallback?.([{ isIntersecting: true } as IntersectionObserverEntry]);
  });
}

function renderList(
  loadMoreAction: jest.Mock,
  initialPage: PaginatedFollowingObjectsView = page(['a', 'b'], true),
) {
  return render(
    <UserSocialObjectsList
      profileAccountName="alice"
      initialPage={initialPage}
      sort="weight"
      locale="en-US"
      viewerUsername={null}
      loadMoreAction={loadMoreAction}
    />,
  );
}

function rowIds(): (string | null)[] {
  return screen.queryAllByTestId('row').map((el) => el.textContent);
}

beforeEach(() => {
  observerCallback = null;
  global.IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
    observerCallback = callback;
    return {
      observe: jest.fn(),
      disconnect: jest.fn(),
      unobserve: jest.fn(),
      takeRecords: jest.fn(),
      root: null,
      rootMargin: '',
      thresholds: [],
    };
  }) as unknown as typeof IntersectionObserver;
});

describe('UserSocialObjectsList', () => {
  it('loads the next page when the end of the list scrolls into view', async () => {
    const loadMore = jest.fn().mockResolvedValue(page(['c', 'd'], true));
    renderList(loadMore);

    await scrollToEnd();

    expect(loadMore).toHaveBeenCalledWith('alice', 'weight', 'en-US', 2);
    expect(rowIds()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps the load-more control for keyboards only', () => {
    renderList(jest.fn());

    expect(screen.getByRole('button', { name: 'load_more' }).className).toBe('sr-only');
  });

  it('does not repeat an object the next page returns again', async () => {
    const loadMore = jest.fn().mockResolvedValue(page(['b', 'c'], false));
    renderList(loadMore);

    await scrollToEnd();

    expect(rowIds()).toEqual(['a', 'b', 'c']);
  });

  it.each([
    ['an empty page', [] as string[]],
    ['a page of already listed objects', ['a', 'b']],
  ])('stops after %s even when the server still reports more', async (_label, ids) => {
    const loadMore = jest.fn().mockResolvedValue(page(ids, true));
    renderList(loadMore);

    await scrollToEnd();

    expect(rowIds()).toEqual(['a', 'b']);
    expect(screen.queryByRole('button', { name: 'load_more' })).toBeNull();
  });

  it('does not observe when the first page is the whole list', () => {
    renderList(jest.fn(), page(['a'], false));

    expect(global.IntersectionObserver).not.toHaveBeenCalled();
  });

  it('pauses auto-loading after a failed page and shows a visible retry', async () => {
    const loadMore = jest
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(page(['c'], false));
    renderList(loadMore);

    await scrollToEnd();

    const retry = screen.getByRole('button', { name: 'load_more' });
    expect(retry.className).not.toBe('sr-only');
    expect(rowIds()).toEqual(['a', 'b']);

    await act(async () => {
      retry.click();
    });

    expect(loadMore).toHaveBeenCalledTimes(2);
    expect(rowIds()).toEqual(['a', 'b', 'c']);
  });
});
