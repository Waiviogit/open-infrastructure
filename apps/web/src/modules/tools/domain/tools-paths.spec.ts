import { isToolsHubPath, resolveToolsNavId } from './tools-paths';

describe('tools-paths', () => {
  it('maps /api-keys into the tools hub and its own nav item', () => {
    expect(isToolsHubPath('/api-keys')).toBe(true);
    expect(resolveToolsNavId('/api-keys')).toBe('api-keys');
  });

  it.each([
    ['/hidden-posts', 'hidden-posts'],
    ['/muted-users', 'muted-users'],
  ] as const)('maps %s into the tools hub and its own nav item', (pathname, navId) => {
    expect(isToolsHubPath(pathname)).toBe(true);
    expect(resolveToolsNavId(pathname)).toBe(navId);
  });

  describe('isToolsHubPath', () => {
    it('matches tools hub routes', () => {
      expect(isToolsHubPath('/tools')).toBe(true);
      expect(isToolsHubPath('/drafts')).toBe(true);
      expect(isToolsHubPath('/settings')).toBe(true);
      expect(isToolsHubPath('/edit-profile')).toBe(true);
      expect(isToolsHubPath('/notifications/settings')).toBe(true);
    });

    it('does not match notifications feed', () => {
      expect(isToolsHubPath('/notifications')).toBe(false);
    });
  });

  describe('resolveToolsNavId', () => {
    it('returns notifications for settings path', () => {
      expect(resolveToolsNavId('/notifications/settings')).toBe('notifications');
    });

    it('returns notifications for /tools redirect entry', () => {
      expect(resolveToolsNavId('/tools')).toBe('notifications');
    });

    it('returns drafts for drafts path', () => {
      expect(resolveToolsNavId('/drafts')).toBe('drafts');
    });

    it('returns settings for settings path', () => {
      expect(resolveToolsNavId('/settings')).toBe('settings');
    });

    it('returns edit-profile for the edit profile path', () => {
      expect(resolveToolsNavId('/edit-profile')).toBe('edit-profile');
    });
  });
});
