'use client';

import { useState, useTransition } from 'react';

import { useI18n } from '@/i18n/providers/i18n-provider';
import type { MessageKey, Translate } from '@/i18n/types';
import type { IconName } from '@/icons';
import { useObjectTypeLabel } from '@/modules/object/presentation/hooks/use-object-type-label';
import { useLoginModal } from '@/modules/auth';
import { iconForDiscoverObjectType } from '@/modules/discover/domain/discover-type-icons';
import { objectFields, type ProjectedObjectView } from '@/modules/feed/application/dto/object-fields';
import { ObjectThumbnail, UserAvatar, useEffectiveNav } from '@/shared/presentation';

import {
  loadMoreHomeFeedFilterObjectsAction,
  loadMoreHomeFeedFilterUsersAction,
} from '@/app/(app)/(hub)/(home)/home-feed.actions';

import type {
  HomeFeedFilterObject,
  HomeFeedFiltersView,
  HomeFeedFilterTypeView,
  HomeFeedFilterUser,
} from '../../../application/dto/home-feed-filters.dto';
import {
  HOME_FEED_TAB_SORTS,
  buildHomeFeedHref,
  homeFeedFilterKey,
  isSameHomeFeedFilter,
  parseHomeFeedFilter,
  resolveHomeFeedFilter,
  type HomeFeedFilter,
  type HomeFeedSort,
} from '../../../domain/home-feed-filter';
import { HOME_FEED_TABS, type HomeFeedTabKey } from '../../../domain/home-feed-tabs';
import { useReportHomeFeedActiveFilterLabel } from './home-feed-active-filter-label';
import {
  HomeFeedFilterCount,
  HomeFeedFilterLink,
  HomeFeedFilterSection,
  HomeFeedFilterShowMore,
} from './home-feed-filter-rows';

const ROW_AVATAR_SIZE = 20;

const SORT_LABEL_KEYS: Readonly<Record<HomeFeedSort, MessageKey>> = {
  trending: 'home_feed_filter_trending',
  hot: 'home_feed_filter_hot',
  new: 'home_feed_filter_new',
};

const SORTS: readonly { sort: HomeFeedSort; icon: IconName; labelKey: MessageKey }[] = [
  { sort: 'trending', icon: 'trending-up', labelKey: SORT_LABEL_KEYS.trending },
  { sort: 'hot', icon: 'zap', labelKey: SORT_LABEL_KEYS.hot },
  { sort: 'new', icon: 'clock', labelKey: SORT_LABEL_KEYS.new },
];

export type HomeFeedFiltersPanelProps = {
  tab: HomeFeedTabKey;
  signedIn: boolean;
  /**
   * Followed accounts / objects that have items on this tab, with counters; `null` for
   * guests or when unavailable.
   */
  summary: HomeFeedFiltersView | null;
  /** Tabs where the server-rendered URL's author / object has items. */
  presence?: { filterKey: string; tabs: readonly HomeFeedTabKey[] };
};

function objectName(item: HomeFeedFilterObject): string {
  const projected = item.object as ProjectedObjectView | null;
  return (projected && objectFields.name(projected)) || item.objectId;
}

function objectImage(item: HomeFeedFilterObject): string | undefined {
  const projected = item.object as ProjectedObjectView | null;
  return projected ? objectFields.image(projected) : undefined;
}

/** Followed object's name from the rail summary; the id when it is not on the first page. */
function followedObjectName(summary: HomeFeedFiltersView | null, objectId: string): string {
  for (const type of summary?.objectTypes ?? []) {
    const item = type.objects.items.find((entry) => entry.objectId === objectId);
    if (item) {
      return objectName(item);
    }
  }
  return objectId;
}

/** Name of the applied filter, as its rail row shows it (mobile drawer trigger). */
function activeFilterLabel(
  filter: HomeFeedFilter,
  summary: HomeFeedFiltersView | null,
  t: Translate,
): string {
  switch (filter.kind) {
    case 'my':
      return t('home_feed_filter_my_feed');
    case 'author':
      return `@${filter.account}`;
    case 'object':
      return followedObjectName(summary, filter.objectId);
    default:
      return t(SORT_LABEL_KEYS[filter.kind]);
  }
}

/**
 * Hub left rail: exactly one active filter for every tab. Sorts and My feed first, then
 * followed accounts and followed objects by type with "new in 3 days" counters.
 */
export function HomeFeedFiltersPanel({
  tab,
  signedIn,
  summary,
  presence,
}: HomeFeedFiltersPanelProps) {
  const { t } = useI18n();
  const { search } = useEffectiveNav();
  const requested = parseHomeFeedFilter(new URLSearchParams(search));
  // Presence belongs to the filter the server rendered; a just-clicked row (always present
  // on this tab) has none yet and is treated as present, so it highlights at once.
  const presentTabs =
    presence && requested && homeFeedFilterKey(requested) === presence.filterKey
      ? presence.tabs
      : undefined;
  const { effective } = resolveHomeFeedFilter(tab, requested, signedIn, presentTabs);
  const tabHref = HOME_FEED_TABS.find((entry) => entry.key === tab)?.href ?? '/';
  const hrefFor = (filter: HomeFeedFilter | null) => buildHomeFeedHref(tabHref, filter);
  const isActive = (filter: HomeFeedFilter) => isSameHomeFeedFilter(filter, effective);
  useReportHomeFeedActiveFilterLabel(activeFilterLabel(effective, summary, t));

  return (
    <nav aria-label={t('home_feed_filters_aria')} className="flex min-w-0 flex-col gap-card-padding p-2">
      <div className="flex flex-col gap-0.5">
        {SORTS.filter(({ sort }) => HOME_FEED_TAB_SORTS[tab].includes(sort)).map(
          ({ sort, icon, labelKey }) => (
            <HomeFeedFilterLink
              key={sort}
              href={hrefFor({ kind: sort })}
              active={isActive({ kind: sort })}
              icon={icon}
            >
              {t(labelKey)}
            </HomeFeedFilterLink>
          ),
        )}
        {signedIn ? (
          <HomeFeedFilterLink href={hrefFor(null)} active={isActive({ kind: 'my' })} icon="rss">
            {t('home_feed_filter_my_feed')}
          </HomeFeedFilterLink>
        ) : null}
      </div>

      {signedIn ? (
        summary ? (
          <HomeFeedFollowSections tab={tab} summary={summary} hrefFor={hrefFor} isActive={isActive} />
        ) : null
      ) : (
        <HomeFeedFiltersGuestPrompt />
      )}
    </nav>
  );
}

type FollowSectionsProps = {
  tab: HomeFeedTabKey;
  summary: HomeFeedFiltersView;
  hrefFor: (filter: HomeFeedFilter | null) => string;
  isActive: (filter: HomeFeedFilter) => boolean;
};

function HomeFeedFollowSections({ tab, summary, hrefFor, isActive }: FollowSectionsProps) {
  const { t } = useI18n();
  if (summary.users.total === 0 && summary.objectTypes.length === 0) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {summary.countsAvailable ? (
        <p className="px-2 text-caption text-muted">{t('home_feed_filters_window')}</p>
      ) : null}
      {summary.users.total > 0 ? (
        <HomeFeedPeopleSection tab={tab} summary={summary} hrefFor={hrefFor} isActive={isActive} />
      ) : null}
      {summary.objectTypes.map((type) => (
        <HomeFeedObjectTypeSection
          key={type.objectType}
          tab={tab}
          type={type}
          hrefFor={hrefFor}
          isActive={isActive}
        />
      ))}
    </div>
  );
}

function countLabel(t: Translate, count: number | null): string {
  return t('home_feed_filter_count_aria', { count: count ?? 0 });
}

function HomeFeedPeopleSection({ tab, summary, hrefFor, isActive }: FollowSectionsProps) {
  const { t } = useI18n();
  const [users, setUsers] = useState<HomeFeedFilterUser[]>(summary.users.items);
  const [hasMore, setHasMore] = useState(summary.users.hasMore);
  const [collapsed, setCollapsed] = useState(!(summary.users.items[0]?.count ?? 0));
  const [pending, startTransition] = useTransition();

  const showMore = () =>
    startTransition(async () => {
      const page = await loadMoreHomeFeedFilterUsersAction(tab, users.length);
      setUsers((prev) => [...prev, ...page.items.filter((u) => !prev.some((p) => p.name === u.name))]);
      setHasMore(page.hasMore);
    });

  const title = t('home_feed_filter_section_people');
  return (
    <HomeFeedFilterSection
      id="home-feed-filter-people"
      title={title}
      icon="users"
      collapsed={collapsed}
      onToggle={() => setCollapsed((value) => !value)}
      toggleLabel={t('home_feed_filter_type_toggle', { type: title })}
    >
      {users.map((user) => {
        const filter: HomeFeedFilter = { kind: 'author', account: user.name };
        return (
          <HomeFeedFilterLink
            key={user.name}
            href={hrefFor(filter)}
            active={isActive(filter)}
            title={`@${user.name}`}
            leading={
              <UserAvatar
                username={user.name}
                avatarUrl={user.avatarUrl}
                size={ROW_AVATAR_SIZE}
                className="shrink-0"
              />
            }
            trailing={<HomeFeedFilterCount count={user.count} label={countLabel(t, user.count)} />}
          >
            {user.name}
          </HomeFeedFilterLink>
        );
      })}
      {hasMore ? (
        <HomeFeedFilterShowMore pending={pending} onClick={showMore} label={t('home_feed_filter_show_more')} />
      ) : null}
    </HomeFeedFilterSection>
  );
}

type ObjectTypeSectionProps = Omit<FollowSectionsProps, 'summary'> & { type: HomeFeedFilterTypeView };

function HomeFeedObjectTypeSection({ tab, type, hrefFor, isActive }: ObjectTypeSectionProps) {
  const { t } = useI18n();
  const objectTypeLabel = useObjectTypeLabel();
  const [objects, setObjects] = useState<HomeFeedFilterObject[]>(type.objects.items);
  const [hasMore, setHasMore] = useState(type.objects.hasMore);
  const [collapsed, setCollapsed] = useState(!(type.objects.items[0]?.count ?? 0));
  const [pending, startTransition] = useTransition();

  const showMore = () =>
    startTransition(async () => {
      const page = await loadMoreHomeFeedFilterObjectsAction(tab, type.objectType, objects.length);
      setObjects((prev) => [
        ...prev,
        ...page.items.filter((o) => !prev.some((p) => p.objectId === o.objectId)),
      ]);
      setHasMore(page.hasMore);
    });

  const title = objectTypeLabel(type.objectType, { capitalize: true });
  return (
    <HomeFeedFilterSection
      id={`home-feed-filter-type-${type.objectType}`}
      title={title}
      icon={iconForDiscoverObjectType(type.objectType)}
      count={<HomeFeedFilterCount count={type.count} label={countLabel(t, type.count)} />}
      collapsed={collapsed}
      onToggle={() => setCollapsed((value) => !value)}
      toggleLabel={t('home_feed_filter_type_toggle', { type: title })}
    >
      {objects.map((item) => {
        const filter: HomeFeedFilter = { kind: 'object', objectId: item.objectId };
        const name = objectName(item);
        return (
          <HomeFeedFilterLink
            key={item.objectId}
            href={hrefFor(filter)}
            active={isActive(filter)}
            title={name}
            leading={
              <ObjectThumbnail
                src={objectImage(item)}
                size={ROW_AVATAR_SIZE}
                className="shrink-0 rounded-btn"
              />
            }
            trailing={<HomeFeedFilterCount count={item.count} label={countLabel(t, item.count)} />}
          >
            {name}
          </HomeFeedFilterLink>
        );
      })}
      {hasMore ? (
        <HomeFeedFilterShowMore pending={pending} onClick={showMore} label={t('home_feed_filter_show_more')} />
      ) : null}
    </HomeFeedFilterSection>
  );
}

function HomeFeedFiltersGuestPrompt() {
  const { t } = useI18n();
  const { openLogin } = useLoginModal();
  return (
    <div className="flex flex-col gap-2 rounded-card border border-border bg-surface p-card-padding">
      <p className="text-body-sm text-fg-secondary">{t('home_feed_filters_guest_body')}</p>
      <button
        type="button"
        className="self-start rounded-btn bg-accent px-3 py-1.5 text-body-sm font-weight-label text-accent-fg hover:opacity-90"
        onClick={() => openLogin()}
      >
        {t('home_feed_filters_sign_in')}
      </button>
    </div>
  );
}
