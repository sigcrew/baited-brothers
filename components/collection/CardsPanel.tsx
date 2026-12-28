import { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { UserCatch } from "@/src/hooks/useUserCatches";
import { CatchArchiveCard } from "@/components/collection/CatchArchiveCard";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  monoFont,
} from "@/src/theme/fieldJournal";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import { useRouter } from "expo-router";
import { ShareCatchCardModal } from "@/components/share/ShareCatchCardModal";
import { shareCatchFromUserCatch } from "@/src/lib/shareCard";
import { getCatchPlaceName } from "@/src/lib/savedPlaces";

type CardsPanelProps = {
  insetsBottom: number;
  catches: UserCatch[];
  /** 출조 id → 출조 장소 이름. 장소 이름이 없는 조과 카드에 대신 보여 준다. */
  tripSpotNames?: ReadonlyMap<string, string>;
  isLoading: boolean;
  isRefreshing: boolean;
  isLoggedIn: boolean;
  onRefresh: () => void;
  onLoginPress?: () => void;
  requestedCatchId?: string;
  onRequestedCatchOpened?: () => void;
  onEditCatch?: (item: UserCatch) => void;
  baseAccessibilityHidden?: boolean;
  onOverlayVisibilityChange?: (visible: boolean) => void;
};

const CatchCardTile = ({
  item,
  fallbackLocationName,
  onPress,
}: {
  item: UserCatch;
  fallbackLocationName?: string;
  onPress: () => void;
}) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.84}
    accessibilityRole="button"
    accessibilityLabel={`${item.fish?.name_ko ?? item.fish?.name ?? item.custom_species_name ?? "어종"} 조과 카드 열기`}
    className="mb-5"
    style={{ width: "48%" }}
  >
    <CatchArchiveCard
      item={item}
      variant="compact"
      fallbackLocationName={fallbackLocationName}
    />
  </TouchableOpacity>
);

const NO_TRIP_SPOT_NAMES: ReadonlyMap<string, string> = new Map();

const CatchDetailModal = ({
  item,
  fallbackLocationName,
  visible,
  onClose,
  onLocationPress,
  onEdit,
  onShare,
}: {
  item: UserCatch | null;
  fallbackLocationName?: string;
  visible: boolean;
  onClose: () => void;
  onLocationPress: (item: UserCatch) => void;
  onEdit?: (item: UserCatch) => void;
  onShare: (item: UserCatch) => void;
}) => {
  const insets = useSafeAreaInsets();
  const [actionMenuVisible, setActionMenuVisible] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const actionGuard = useRef(false);

  useEffect(() => {
    if (!visible) {
      setActionMenuVisible(false);
      setActionPending(false);
      actionGuard.current = false;
    }
  }, [visible]);

  const runAction = (action: () => void) => {
    if (actionGuard.current) return;
    actionGuard.current = true;
    setActionPending(true);
    setActionMenuVisible(false);
    action();
  };

  if (!item) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      presentationStyle="overFullScreen"
      onRequestClose={
        actionMenuVisible ? () => setActionMenuVisible(false) : onClose
      }
    >
      <View
        accessibilityViewIsModal
        className="flex-1 items-center justify-center px-4"
        style={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}
      >
        {!actionMenuVisible ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="카드 상세 닫기"
              onPress={onClose}
              style={{
                position: "absolute",
                inset: 0,
                backgroundColor: "rgba(5, 28, 35, 0.68)",
              }}
            />
            <View
              style={{
                width: "100%",
                maxWidth: 430,
                backgroundColor: FIELD_COLORS.foam,
              }}
            >
              <CatchArchiveCard
                item={item}
                variant="detail"
                fallbackLocationName={fallbackLocationName}
                onLocationPress={
                  item.location_lat != null && item.location_lng != null
                    ? () => onLocationPress(item)
                    : undefined
                }
                onMorePress={() => setActionMenuVisible(true)}
              />
            </View>
          </>
        ) : null}
        {actionMenuVisible ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="조과 카드 메뉴 닫기"
              onPress={() => setActionMenuVisible(false)}
              style={{
                position: "absolute",
                inset: 0,
                backgroundColor: "rgba(5, 28, 35, 0.78)",
              }}
            />
            <View
              className="absolute bottom-0 left-0 right-0 border-t bg-white px-6 pt-3"
              style={{
                borderColor: FIELD_COLORS.rule,
                paddingBottom: Math.max(insets.bottom + 8, 20),
              }}
            >
              <View
                className="mb-3 h-1 w-10 self-center"
                style={{ backgroundColor: FIELD_COLORS.rule }}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="공유 카드 만들기"
                disabled={actionPending}
                accessibilityState={{ disabled: actionPending }}
                onPress={() => runAction(() => onShare(item))}
                className="h-14 flex-row items-center border px-5"
                style={{ borderColor: FIELD_COLORS.rule }}
              >
                <FontAwesome
                  name="share-alt"
                  size={17}
                  color={FIELD_COLORS.orange}
                />
                <Text
                  className="ml-4"
                  style={{
                    color: FIELD_COLORS.ink,
                    fontFamily: bodyExtraBoldFont,
                  }}
                >
                  공유 카드 만들기
                </Text>
              </TouchableOpacity>
              {onEdit ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="조과 기록 수정"
                disabled={actionPending}
                accessibilityState={{ disabled: actionPending }}
                onPress={() => runAction(() => onEdit(item))}
                className="mt-3 h-14 flex-row items-center border px-5"
                style={{ borderColor: FIELD_COLORS.rule }}
              >
                <FontAwesome
                  name="pencil"
                  size={17}
                  color={FIELD_COLORS.teal}
                />
                <Text
                  className="ml-4"
                  style={{
                    color: FIELD_COLORS.ink,
                    fontFamily: bodyExtraBoldFont,
                  }}
                >
                  기록 수정
                </Text>
              </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="조과 카드 메뉴 취소"
                disabled={actionPending}
                accessibilityState={{ disabled: actionPending }}
                onPress={() => setActionMenuVisible(false)}
                className="mt-3 h-12 items-center justify-center"
              >
                <Text
                  style={{
                    color: FIELD_COLORS.muted,
                    fontFamily: bodyExtraBoldFont,
                  }}
                >
                  취소
                </Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}
      </View>
    </Modal>
  );
};

export const CardsPanel = ({
  insetsBottom,
  catches,
  tripSpotNames = NO_TRIP_SPOT_NAMES,
  isLoading,
  isRefreshing,
  isLoggedIn,
  onRefresh,
  onLoginPress,
  requestedCatchId,
  onRequestedCatchOpened,
  onEditCatch,
  baseAccessibilityHidden = false,
  onOverlayVisibilityChange,
}: CardsPanelProps) => {
  const router = useRouter();
  const [selected, setSelected] = useState<UserCatch | null>(null);
  const [shareItem, setShareItem] = useState<UserCatch | null>(null);
  const [sortDirection, setSortDirection] = useState<"newest" | "oldest">(
    "newest",
  );
  const overlayVisible = Boolean(selected || shareItem);
  const sortedCatches = useMemo(
    () =>
      [...catches].sort((left, right) =>
        sortDirection === "newest"
          ? right.caught_at.localeCompare(left.caught_at)
          : left.caught_at.localeCompare(right.caught_at),
      ),
    [catches, sortDirection],
  );

  useEffect(() => {
    if (!requestedCatchId) return;

    const requestedCatch = catches.find((item) => item.id === requestedCatchId);
    if (!requestedCatch) return;

    setSelected(requestedCatch);
    void trackAnalyticsEvent("catch_card_opened", { source: "linked" });
    onRequestedCatchOpened?.();
  }, [catches, onRequestedCatchOpened, requestedCatchId]);

  useEffect(() => {
    if (!selected) return;
    const updatedCatch = catches.find((item) => item.id === selected.id);
    if (updatedCatch) setSelected(updatedCatch);
  }, [catches, selected?.id]);

  useEffect(() => {
    onOverlayVisibilityChange?.(overlayVisible);
    return () => onOverlayVisibilityChange?.(false);
  }, [onOverlayVisibilityChange, overlayVisible]);

  if (!isLoggedIn) {
    return (
      <View className="flex-1 items-center justify-center px-8">
        <Text className="text-lg font-semibold text-slate-900">조과 카드</Text>
        <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-center text-sm leading-5 text-slate-500">
          로그인하면 인증한 조과가 앨범으로 쌓입니다.
        </Text>
        {onLoginPress ? (
          <TouchableOpacity
            onPress={onLoginPress}
            className="mt-5 rounded-xl bg-slate-900 px-5 py-3"
          >
            <Text className="font-medium text-white">로그인</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={FIELD_COLORS.teal} />
      </View>
    );
  }

  return (
    <>
      <FlatList
        accessibilityElementsHidden={baseAccessibilityHidden || overlayVisible}
        importantForAccessibility={
          baseAccessibilityHidden || overlayVisible
            ? "no-hide-descendants"
            : "auto"
        }
        data={sortedCatches}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: "space-between" }}
        contentContainerClassName="px-5"
        contentContainerStyle={{
          paddingTop: 0,
          paddingBottom: insetsBottom + 28,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={FIELD_COLORS.teal}
          />
        }
        ListHeaderComponent={
          <View className="mb-5 border-b py-5" style={{ borderColor: FIELD_COLORS.rule }}>
            <View className="flex-row items-center justify-between"><Text className="text-xl" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>나의 조과 카드 <Text style={{ color: FIELD_COLORS.orange }}>{String(catches.length).padStart(2, "0")}</Text></Text><TouchableOpacity
              onPress={() =>
                setSortDirection((current) =>
                  current === "newest" ? "oldest" : "newest",
                )
              }
              accessibilityRole="button"
              accessibilityLabel={`카드 정렬, 현재 ${sortDirection === "newest" ? "최신순" : "오래된순"}`}
              className="flex-row items-center py-2"
            ><Text className="mr-2" style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>정렬</Text><FontAwesome name="sliders" size={18} color={FIELD_COLORS.teal} /></TouchableOpacity></View>
            <Text className="mt-5 text-[12px] tracking-[1.5px]" style={{ color: FIELD_COLORS.ink, fontFamily: monoFont }}>CATCH ARCHIVE {new Date().getFullYear()}</Text>
          </View>
        }
        ListEmptyComponent={
          <View className="mt-6 items-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-12">
            <Text className="font-semibold text-slate-900">아직 카드가 없어요</Text>
            <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-center text-sm leading-5 text-slate-500">
              기록하기로 첫 조과를 남기면{"\n"}앨범에 카드가 생깁니다.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <CatchCardTile
            item={item}
            fallbackLocationName={getCatchPlaceName(item, tripSpotNames)}
            onPress={() => {
              setSelected(item);
              void trackAnalyticsEvent("catch_card_opened", {
                source: "archive",
              });
            }}
          />
        )}
      />
      <CatchDetailModal
        item={selected}
        fallbackLocationName={
          selected ? getCatchPlaceName(selected, tripSpotNames) : undefined
        }
        visible={Boolean(selected)}
        onClose={() => setSelected(null)}
        onLocationPress={(item) => {
          setSelected(null);
          router.push({
            pathname: "/(tabs)/map",
            params: { focusId: `catch:${item.id}` },
          });
        }}
        onEdit={
          onEditCatch
            ? (item) => {
                setSelected(null);
                onEditCatch(item);
              }
            : undefined
        }
        onShare={(item) => {
          setSelected(null);
          setShareItem(item);
        }}
      />
      <ShareCatchCardModal
        item={shareItem ? shareCatchFromUserCatch(shareItem) : null}
        visible={Boolean(shareItem)}
        onClose={() => setShareItem(null)}
        source="archive"
      />
    </>
  );
};
