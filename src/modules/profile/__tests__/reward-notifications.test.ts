import {
  cosmeticsUnlockedBetween,
  NO_REWARD_NOTIFICATIONS,
  nextRewardNotifications,
} from '@/modules/profile/reward-notifications';

// Scarf unlocks at 50 pts, shirt-siggi at 200, cowboy hat at level 2 (30 pts).

describe('cosmeticsUnlockedBetween', () => {
  it('finds a points-based unlock crossed by the change', () => {
    expect(cosmeticsUnlockedBetween(40, 55).map((i) => i.id)).toEqual(['scarf-classic']);
  });

  it('finds a level-based unlock crossed by the change', () => {
    expect(cosmeticsUnlockedBetween(29, 30).map((i) => i.id)).toEqual(['hat-cowboy']);
  });

  it('ignores items whose condition was already met before', () => {
    expect(cosmeticsUnlockedBetween(55, 60)).toEqual([]);
  });

  it('ignores figure and rallye unlocks, which points cannot trigger', () => {
    const kinds = cosmeticsUnlockedBetween(0, 10_000).map((i) => i.unlock.kind);
    expect(kinds.every((k) => k === 'points' || k === 'level')).toBe(true);
  });
});

describe('nextRewardNotifications', () => {
  it('raises a level-up when a threshold is crossed', () => {
    const next = nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 29, 30);
    expect(next.levelUp).toEqual({ oldPoints: 29, newPoints: 30 });
    expect(next.cosmeticUnlock).toBeNull();
  });

  it('raises a level-up from zero points', () => {
    expect(nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 0, 40).levelUp).toEqual({
      oldPoints: 0,
      newPoints: 40,
    });
  });

  it('raises a cosmetic unlock without a level change', () => {
    const next = nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 180, 205);
    expect(next.levelUp).toBeNull();
    expect(next.cosmeticUnlock).toEqual({ itemIds: ['shirt-siggi'] });
  });

  it('raises nothing when neither level nor unlocks change', () => {
    expect(nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 0, 10)).toBe(NO_REWARD_NOTIFICATIONS);
  });

  it('raises nothing when points go down', () => {
    expect(nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 60, 20)).toBe(NO_REWARD_NOTIFICATIONS);
  });

  it('extends a pending level-up instead of stacking a second one', () => {
    const first = nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 20, 35);
    const second = nextRewardNotifications(first, 35, 80);
    expect(second.levelUp).toEqual({ oldPoints: 20, newPoints: 80 });
  });

  it('merges cosmetic unlocks that arrive while one is still pending', () => {
    const first = nextRewardNotifications(NO_REWARD_NOTIFICATIONS, 40, 55);
    const second = nextRewardNotifications(first, 180, 205);
    expect(second.cosmeticUnlock).toEqual({ itemIds: ['scarf-classic', 'shirt-siggi'] });
  });
});
