import { useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { View, StyleSheet, Pressable, Alert } from "react-native";
import { useRouter } from "expo-router";
import { CelebrationCard } from "@/components/game/celebration-card";
import { GameCard } from "@/components/game/game-card";
import { GameButton } from "@/components/game/game-button";
import { ThemedText } from "@/components/themed-text";
import {
  Depth,
  Palette,
  Radii,
  Spacing,
  Surface,
  UniCorporate,
} from "@/constants/theme";
import { Rallye } from "@/data/rallyes";
import { challenges, Challenge } from "@/data/challenges";
import { useChallengeStore } from "@/modules/challenges/challenge-store";
import { useRallyeStore } from "@/modules/rallyes/rallye-store";
import { useGoToRallyeStation } from "./go-to-station";
import { GroupSetupModal } from "./group-setup-modal";
import { rallyeProgress } from "./rallye-progress";

const RALLYE_BGS: Record<string, any> = {
  "onboarding-tour": require("@/assets/images/rallye-bg-1.jpg"),
  "campus-tour": require("@/assets/images/rallye-bg-2.jpg"),
  "siegen-city-culture": require("@/assets/images/rallye-bg-3.jpg"),
  "cafeteria-crawl": require("@/assets/images/rallye-bg-4.jpg"),
  "library-explorer": require("@/assets/images/rallye-bg-5.jpg"),
};

const RALLYE_EMOJIS: Record<string, string> = {
  "onboarding-tour": "🎓",
  "campus-tour": "🗺️",
  "siegen-city-culture": "🏰",
  "cafeteria-crawl": "☕",
  "library-explorer": "📚",
};

interface RallyePathProps {
  rallye: Rallye;
  lang: "de" | "en";
  t: (key: string, options?: Record<string, unknown>) => string;
  // A placeless quiz has no map target; lets the parent scroll its card into view.
  onFocusPlacelessChallenge?: (challengeId: string) => void;
}

// nodeOffsets are px from the row center; each connector is a bar rotated and
// sized to join two node centers.
const NODE_SIZE = 64;
const ROW_GAP = Spacing.five;
const ROW_STEP = NODE_SIZE + ROW_GAP; // vertical distance between node centers
const CONNECTOR_THICKNESS = 10;

const NODE_OFFSETS = [0, 44, 64, 44, 0, -44, -64, -44];
// Decorative emojis placed beside the path, cycling per node.
const DECORATIONS = ["🌳", "🍄", "🌺", "🌲", "🦊", "🦉", "🍁", "🦋"];

// Purely decorative glyphs (emojis) stay out of the screen reader (iOS + Android).
const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: "no-hide-descendants",
} as const;

export function RallyePath({ rallye, lang, t, onFocusPlacelessChallenge }: RallyePathProps) {
  const { statusFor } = useChallengeStore();
  const {
    completedRallyes,
    activeRallyeId,
    startRallye,
    abandonRallye,
    acknowledgeRallye,
    acknowledgedRallyes,
    isGroupMode,
    groupMembers,
    currentMemberIndex,
  } = useRallyeStore();
  const router = useRouter();
  const [groupSetupOpen, setGroupSetupOpen] = useState(false);
  // Clamped to two lines; tapping reveals the rest.
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);

  const rallyeChallenges = rallye.challengeIds
    .map((id) => challenges.find((c) => c.id === id))
    .filter((c): c is Challenge => c !== undefined);

  const progress = rallyeProgress(
    rallye,
    (id) => statusFor(id) === "completed",
  );
  const isRallyeCompleted = completedRallyes.includes(rallye.id);
  const isCelebrationDismissed = (acknowledgedRallyes ?? []).includes(
    rallye.id,
  );
  const pathHeight = (rallyeChallenges.length - 1) * ROW_STEP + NODE_SIZE;

  const goToChallenge = useGoToRallyeStation(onFocusPlacelessChallenge);

  // Continue = go to the next open station, not just the map.
  const continueRallye = () => {
    const next = rallyeChallenges.find((c) => statusFor(c.id) !== "completed");
    if (next) {
      goToChallenge(next);
    } else {
      router.navigate("/");
    }
  };

  // `afterStart` runs only once the rallye actually started (not on cancel).
  const afterStartRef = useRef<(() => void) | undefined>(undefined);
  const requestStart = (afterStart?: () => void) => {
    afterStartRef.current = afterStart;
    if (rallye.isGroupAllowed) {
      setGroupSetupOpen(true);
      return;
    }
    const start = () => {
      startRallye(rallye.id);
      afterStart?.();
    };
    if (activeRallyeId && activeRallyeId !== rallye.id) {
      Alert.alert(
        t("profile.switchRallye.title"),
        t("profile.switchRallye.body"),
        [
          {
            text: t("profile.switchRallye.cancel"),
            style: "cancel",
          },
          {
            text: t("profile.switchRallye.confirm"),
            style: "destructive",
            onPress: start,
          },
        ],
      );
      return;
    }
    start();
  };

  return (
    <GameCard style={styles.card}>
      <View style={styles.bgContainer}>
        <Image
          source={RALLYE_BGS[rallye.id] || RALLYE_BGS["onboarding-tour"]}
          style={styles.bgImage}
          contentFit="cover"
        />
      </View>
      {/* ── Card header: icon, title, description, reward chip ────────── */}
      <View style={styles.contentOverlay}>
        <View style={styles.headerRow}>
          <View style={styles.headerIcon} {...DECORATIVE}>
            <ThemedText style={styles.headerIconGlyph}>
              {RALLYE_EMOJIS[rallye.id] || "🗺️"}
            </ThemedText>
          </View>
          <View style={styles.headerText}>
            <ThemedText type="defaultSemiBold">{rallye.title[lang]}</ThemedText>
            <Pressable
              onPress={() => setDescriptionExpanded((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={t(
                descriptionExpanded
                  ? "profile.rallyeDescriptionCollapse"
                  : "profile.rallyeDescriptionExpand",
              )}
            >
              <ThemedText
                testID="rallye-description"
                type="small"
                themeColor="textSecondary"
                numberOfLines={descriptionExpanded ? undefined : 2}
              >
                {rallye.description[lang]}
              </ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.progressChip}>
            <ThemedText type="smallBold" style={styles.progressChipText}>
              {t("profile.rallyeProgress", {
                current: progress.completed,
                total: progress.total,
              })}
            </ThemedText>
          </View>
          {/* Only where Start is offered; once running, the roster says it. */}
          {rallye.isGroupAllowed &&
            !isRallyeCompleted &&
            activeRallyeId !== rallye.id && (
              <View style={styles.groupChip}>
                <ThemedText style={{ fontSize: 14 }} {...DECORATIVE}>
                  🤝
                </ThemedText>
                <ThemedText type="smallBold" style={styles.groupChipText}>
                  {t("profile.rallyeGroup.possibleChip")}
                </ThemedText>
              </View>
            )}
          {!isRallyeCompleted && (
            <View style={styles.rewardChip}>
              <ThemedText style={{ fontSize: 14 }} {...DECORATIVE}>
                🎁
              </ThemedText>
              <ThemedText type="smallBold" style={styles.rewardChipText}>
                +{rallye.rewardPoints}
              </ThemedText>
            </View>
          )}
        </View>

        {activeRallyeId === rallye.id &&
          isGroupMode &&
          groupMembers.length > 0 && (
            <View style={styles.memberChipSection}>
              <ThemedText type="small" themeColor="textSecondary">
                {t("profile.rallyeGroup.turnLabel")}
              </ThemedText>
              <View style={styles.memberChipRow}>
                {groupMembers.map((member, index) => {
                  const isCurrent = index === currentMemberIndex;
                  return (
                    <View
                      key={`${member}-${index}`}
                      style={[
                        styles.memberChip,
                        isCurrent && styles.memberChipActive,
                      ]}
                      accessibilityLabel={
                        isCurrent
                          ? t("profile.rallyeGroup.currentTurnA11y", {
                              name: member,
                            })
                          : undefined
                      }
                    >
                      <ThemedText
                        type="smallBold"
                        style={
                          isCurrent
                            ? styles.memberChipTextActive
                            : styles.memberChipText
                        }
                      >
                        {member}
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            </View>
          )}

        {/* Start/Abort/Continue controls */}
        {!isRallyeCompleted && (
          <View style={styles.actionRow}>
            {activeRallyeId === rallye.id ? (
              <>
                {/* The dense pair reads too heavy at full size; Start stays 'md'. */}
                <GameButton
                  label={t("profile.rallyeContinue")}
                  onPress={continueRallye}
                  size="sm"
                  style={styles.actionButton}
                />
                <GameButton
                  label={t("map.rallye.abort")}
                  onPress={() => abandonRallye()}
                  variant="ghost"
                  size="sm"
                  style={styles.actionButton}
                />
              </>
            ) : (
              <GameButton
                label={t("profile.rallyeStart")}
                onPress={() => requestStart()}
                style={styles.startButton}
              />
            )}
          </View>
        )}
      </View>

      {isRallyeCompleted && !isCelebrationDismissed && (
        <CelebrationCard
          title={t("rewards.rallyeComplete")}
          body={rallye.title[lang]}
          points={rallye.rewardPoints}
          primaryAction={{
            label: t("rewards.continue"),
            onPress: () => acknowledgeRallye(rallye.id),
          }}
        />
      )}

      {/* ── Winding path ─────────────────────────────────────────────── */}
      <View style={[styles.path, { height: pathHeight }]}>
        {rallyeChallenges.map((challenge, index) => {
          const next = rallyeChallenges[index + 1];
          if (!next) return null;

          const fromOffset = NODE_OFFSETS[index % NODE_OFFSETS.length];
          const toOffset = NODE_OFFSETS[(index + 1) % NODE_OFFSETS.length];
          const dx = toOffset - fromOffset;
          const dy = ROW_STEP;
          const length = Math.sqrt(dx * dx + dy * dy);
          const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
          const rowTop = index * ROW_STEP + NODE_SIZE / 2;
          const traveled = statusFor(challenge.id) === "completed";

          return (
            <View
              key={`${challenge.id}-connector`}
              style={[
                styles.connector,
                traveled ? styles.connectorTraveled : styles.connectorLocked,
                {
                  top: rowTop - CONNECTOR_THICKNESS / 2,
                  marginLeft: fromOffset,
                  width: length,
                  transformOrigin: "left center",
                  transform: [{ rotate: `${angleDeg}deg` }],
                },
              ]}
            />
          );
        })}

        {rallyeChallenges.map((challenge, index) => {
          const status = statusFor(challenge.id);
          const isCompleted = status === "completed";
          const isNext =
            !isCompleted &&
            (index === 0 ||
              statusFor(rallyeChallenges[index - 1].id) === "completed");
          const isLocked = !isCompleted && !isNext;

          let backgroundColor: string = UniCorporate.lightGray;
          let iconName: keyof typeof Ionicons.glyphMap = "lock-closed";
          let iconColor: string = UniCorporate.grayBlue;

          if (isCompleted) {
            backgroundColor = Palette.game;
            iconName = "checkmark";
            iconColor = Surface.card;
          } else if (isNext) {
            backgroundColor = Palette.accent;
            iconName =
              challenge.type === "find-place"
                ? "location"
                : challenge.type === "photo"
                  ? "camera"
                  : "help";
            iconColor = Surface.card;
          }

          const offset = NODE_OFFSETS[index % NODE_OFFSETS.length];
          const decoration = DECORATIONS[index % DECORATIONS.length];
          const rowTop = index * ROW_STEP;

          // A stopped rallye is started first, then the station opens.
          const handlePress = () => {
            if (!isNext && !isCompleted) return;
            if (activeRallyeId === rallye.id || isRallyeCompleted) {
              goToChallenge(challenge);
            } else {
              requestStart(() => goToChallenge(challenge));
            }
          };

          return (
            <View
              key={challenge.id}
              style={[
                styles.nodeSlot,
                { top: rowTop, marginLeft: offset - NODE_SIZE / 2 },
              ]}
            >
              {isNext && <View style={styles.nodeGlow} />}

              <Pressable
                onPress={handlePress}
                disabled={isLocked}
                accessibilityRole="button"
                accessibilityLabel={t("rallyes.path.nodeA11y", {
                  title: challenge.title[lang],
                  state: t(
                    isCompleted
                      ? "rallyes.path.stateDone"
                      : isNext
                        ? "rallyes.path.stateNext"
                        : "rallyes.path.stateLocked",
                  ),
                })}
                style={[
                  styles.node,
                  { backgroundColor },
                  isNext && styles.nodeActive,
                ]}
              >
                <Ionicons name={iconName} size={28} color={iconColor} />
                {isCompleted && (
                  <View style={styles.nodeStar} {...DECORATIVE}>
                    <ThemedText style={{ fontSize: 14 }}>⭐</ThemedText>
                  </View>
                )}
              </Pressable>

              {/* Label on the inner side, so it never runs off-screen. */}
              <View
                style={[
                  styles.decoration,
                  offset > 0 ? styles.decorationRight : styles.decorationLeft,
                ]}
                {...DECORATIVE}
              >
                <ThemedText style={{ fontSize: 22 }}>{decoration}</ThemedText>
              </View>

              {!isLocked && (
                <View
                  style={[
                    styles.labelBubble,
                    offset > 0
                      ? styles.labelBubbleRight
                      : styles.labelBubbleLeft,
                  ]}
                >
                  <ThemedText
                    type="smallBold"
                    style={isNext ? { color: Palette.gameDark } : undefined}
                  >
                    {challenge.title[lang]}
                  </ThemedText>
                </View>
              )}
            </View>
          );
        })}
      </View>
      {groupSetupOpen && (
        <GroupSetupModal
          visible={groupSetupOpen}
          rallye={rallye}
          onClose={() => {
            setGroupSetupOpen(false);
            afterStartRef.current = undefined;
          }}
          onStarted={() => afterStartRef.current?.()}
        />
      )}
    </GameCard>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    padding: Spacing.three,
    gap: Spacing.three,
    position: "relative",
  },
  bgContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: Radii.lg,
    overflow: "hidden",
  },
  bgImage: {
    width: "100%",
    height: "100%",
    opacity: 0.5,
  },
  contentOverlay: {
    backgroundColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: Radii.md,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: Radii.md,
    backgroundColor: Surface.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  headerIconGlyph: {
    fontSize: 24,
  },
  headerText: {
    flex: 1,
    gap: Spacing.half,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  progressChip: {
    backgroundColor: UniCorporate.lightGray,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  progressChipText: {
    color: UniCorporate.blue,
  },
  rewardChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.half,
    backgroundColor: Surface.sand,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  rewardChipText: {
    color: Palette.gameDark,
  },
  groupChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.half,
    backgroundColor: Surface.mint,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  groupChipText: {
    color: UniCorporate.blue,
  },
  actionRow: {
    flexDirection: "row",
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  actionButton: {
    // No flex: 1, which stretched even an 'sm' button across half the row.
    flexGrow: 0,
  },
  startButton: {
    width: "100%",
  },
  memberChipSection: {
    gap: Spacing.one,
  },
  memberChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  memberChip: {
    backgroundColor: UniCorporate.lightGray,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radii.pill,
  },
  memberChipActive: {
    backgroundColor: Palette.accent,
  },
  memberChipText: {
    color: UniCorporate.blue,
  },
  memberChipTextActive: {
    color: Surface.card,
  },
  path: {
    width: "100%",
    alignItems: "center",
    position: "relative",
    marginTop: Spacing.two,
  },
  connector: {
    position: "absolute",
    left: "50%",
    height: CONNECTOR_THICKNESS,
    borderRadius: Radii.pill,
  },
  connectorTraveled: {
    backgroundColor: Palette.game,
  },
  connectorLocked: {
    backgroundColor: UniCorporate.lightGray,
  },
  nodeSlot: {
    position: "absolute",
    left: "50%",
    width: NODE_SIZE,
    alignItems: "center",
  },
  node: {
    width: NODE_SIZE,
    height: NODE_SIZE,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: Surface.card,
    ...Depth.floating,
  },
  nodeActive: {
    transform: [{ scale: 1.1 }],
    shadowOpacity: 0.3,
  },
  nodeGlow: {
    position: "absolute",
    width: NODE_SIZE + 16,
    height: NODE_SIZE + 16,
    borderRadius: Radii.pill,
    backgroundColor: Palette.accent,
    opacity: 0.25,
    top: -8,
  },
  nodeStar: {
    position: "absolute",
    top: -6,
    right: -6,
  },
  labelBubble: {
    position: "absolute",
    top: NODE_SIZE / 2 - 14,
    backgroundColor: Surface.card,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    borderRadius: Radii.md,
    ...Depth.raised,
    width: 92,
  },
  labelBubbleLeft: {
    left: NODE_SIZE + Spacing.four,
  },
  labelBubbleRight: {
    right: NODE_SIZE + Spacing.four,
  },
  decoration: {
    position: "absolute",
    top: NODE_SIZE / 2 - 12,
    opacity: 0.8,
  },
  decorationLeft: {
    right: NODE_SIZE + Spacing.one,
  },
  decorationRight: {
    left: NODE_SIZE + Spacing.one,
  },
});
