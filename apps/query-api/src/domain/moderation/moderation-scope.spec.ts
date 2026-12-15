import { buildModerationScope } from './moderation-scope';

describe('buildModerationScope', () => {
  it('adds the viewer to the governance muters as a hider', () => {
    const scope = buildModerationScope('bob', [{ muters: ['mod1'], whitelist: [] }]);

    expect(scope.viewer).toBe('bob');
    expect([...scope.hiders].sort()).toEqual(['bob', 'mod1']);
    expect(scope.muteGroups).toEqual([{ muters: ['mod1'], whitelist: [] }]);
  });

  it('applies only governance moderators for a guest', () => {
    const scope = buildModerationScope(undefined, [{ muters: ['mod1'], whitelist: ['vip'] }]);

    expect(scope.viewer).toBeNull();
    expect(scope.hiders).toEqual(['mod1']);
    expect(scope.muteGroups).toEqual([{ muters: ['mod1'], whitelist: ['vip'] }]);
  });

  it('applies only the viewer when governance has no moderators', () => {
    const scope = buildModerationScope('bob', []);

    expect(scope).toEqual({ viewer: 'bob', muteGroups: [], hiders: ['bob'] });
  });

  it('filters nothing for a guest without governance moderators', () => {
    const scope = buildModerationScope('  ', [{ muters: [], whitelist: ['vip'] }]);

    expect(scope).toEqual({ viewer: null, muteGroups: [], hiders: [] });
  });

  it('lists a moderator of two governance objects once among hiders', () => {
    const scope = buildModerationScope(null, [
      { muters: ['mod1'], whitelist: [] },
      { muters: ['mod1', 'mod2'], whitelist: ['vip'] },
    ]);

    expect([...scope.hiders].sort()).toEqual(['mod1', 'mod2']);
    expect(scope.muteGroups).toHaveLength(2);
  });
});
