import { useEffect, useState } from "react";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import {
  ActivityIndicator,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useCallback, useRef } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supportsTripJournal, type TripJournalDraft } from "@/src/lib/tripCompletion";

import { TripCoverActionSheet } from "@/components/trips/TripCoverActionSheet";
import { TripDateTimePickerModal } from "@/components/trips/TripDateTimePickerModal";
import {
  TripLocationPickerModal,
  type TripPlace,
} from "@/components/trips/TripLocationPickerModal";
import type {
  FishingTrip,
  TripCoverImage,
  UpdateTripInput,
} from "@/src/hooks/useFishingTrips";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  bodySemiBoldFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const pad = (value: number) => String(value).padStart(2, "0");

const defaultScheduledDate = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(6, 0, 0, 0);
  return date;
};

const formatTripDate = (date: Date) =>
  `${date.getFullYear()}. ${pad(date.getMonth() + 1)}. ${pad(date.getDate())}.`;

const formatTripTime = (date: Date) =>
  new Intl.DateTimeFormat("ko-KR", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

const PhotoActionIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
    <Rect x="2" y="3" width="16" height="14" stroke={FIELD_COLORS.teal} strokeWidth="1.8" />
    <Circle cx="7" cy="8" r="1.5" fill={FIELD_COLORS.teal} />
    <Path
      d="m3.5 15 4.2-4.2 3 3 2.4-2.4 3.4 3.6"
      stroke={FIELD_COLORS.teal}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SubmitArrowIcon = () => (
  <Svg width={22} height={20} viewBox="0 0 22 20" fill="none">
    <Line x1="1" y1="10" x2="20" y2="10" stroke="#FFFFFF" strokeWidth="2.4" />
    <Path
      d="m15.5 5.5 4.5 4.5-4.5 4.5"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
  </Svg>
);

type TripFormModalProps = {
  visible: boolean;
  trip?: FishingTrip | null;
  initialPlace?: {
    name: string;
    latitude: number;
    longitude: number;
  } | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (input: UpdateTripInput) => Promise<Error | null>;
};

const SNAP_POINTS = ["92%"];
const emptyJournal: TripJournalDraft = { preparation: "", reflection: "", wind: "", wave: "" };
const prepareFields = [
  { field: "preparation", label: "준비 메모", placeholder: "챙길 채비나 준비할 것", maxLength: 500 },
] as const;
const completedFields = [
  { field: "reflection", label: "돌아보기", placeholder: "다음 출조 때 바꿔볼 점", maxLength: 500 },
  { field: "wind", label: "바람", placeholder: "예: 맞바람이 강했어요", maxLength: 120 },
  { field: "wave", label: "물결", placeholder: "예: 잔물결이 계속 있었어요", maxLength: 120 },
] as const;

export const TripFormModal = ({
  visible,
  trip,
  initialPlace,
  isSaving,
  onClose,
  onSubmit,
}: TripFormModalProps) => {
  const bottomSheetRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();
  const [spotName, setSpotName] = useState("");
  const [scheduledAt, setScheduledAt] = useState(defaultScheduledDate);
  const [dateTimePickerMode, setDateTimePickerMode] = useState<"date" | "time" | null>(null);
  const [memo, setMemo] = useState("");
  const [journal, setJournal] = useState<TripJournalDraft>(emptyJournal);
  const [coverImage, setCoverImage] = useState<TripCoverImage | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [coverActionsVisible, setCoverActionsVisible] = useState(false);
  const [locationPickerVisible, setLocationPickerVisible] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<TripPlace | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [androidInputRevision, setAndroidInputRevision] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setSpotName(trip?.spot_name ?? initialPlace?.name ?? "");
    const tripDate = trip ? new Date(trip.scheduled_at) : null;
    setScheduledAt(tripDate && !Number.isNaN(tripDate.getTime()) ? tripDate : defaultScheduledDate());
    setMemo(trip?.memo ?? "");
    setJournal({
      preparation: trip?.preparation_note ?? "",
      reflection: trip?.reflection_note ?? "",
      wind: trip?.wind_note ?? "",
      wave: trip?.wave_note ?? "",
    });
    setCoverImage(null);
    setRemoveCover(false);
    setCoverActionsVisible(false);
    setDateTimePickerMode(null);
    setLocationPickerVisible(false);
    setSelectedPlace(
      trip?.spot_lat != null && trip?.spot_lng != null
        ? {
            name: trip.spot_name,
            latitude: Number(trip.spot_lat),
            longitude: Number(trip.spot_lng),
          }
        : initialPlace ?? null,
    );
    setFormError(null);
    setAndroidInputRevision((current) => current + 1);
    bottomSheetRef.current?.present();
  }, [initialPlace?.latitude, initialPlace?.longitude, initialPlace?.name, trip, visible]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={0.62}
        pressBehavior="close"
      />
    ),
    [],
  );

  const dismiss = useCallback(() => {
    bottomSheetRef.current?.dismiss();
  }, []);

  const journalFields = supportsTripJournal(trip)
    ? trip?.status === "planned" ? prepareFields : trip?.status === "done" ? completedFields : []
    : [];
  const handleSubmit = async () => {
    if (!spotName.trim()) {
      setFormError("낚시터 이름을 입력해 주세요.");
      return;
    }

    const error = await onSubmit({
      spotName,
      spotLatitude: selectedPlace?.latitude ?? null,
      spotLongitude: selectedPlace?.longitude ?? null,
      scheduledAt,
      memo,
      journal: journalFields.length > 0 ? journal : undefined,
      coverImage: coverImage ?? undefined,
      removeCover: removeCover || undefined,
    });
    if (error) {
      setFormError(error.message);
      return;
    }
    onClose();
  };

  const currentCover = removeCover
    ? null
    : coverImage?.uri ?? trip?.cover_image_url;

  if (!visible) return null;

  return (
    <>
      <BottomSheetModal
        ref={bottomSheetRef}
        accessibilityViewIsModal
        backdropComponent={renderBackdrop}
        backgroundStyle={styles.sheetBackground}
        enableDynamicSizing={false}
        enablePanDownToClose
        handleIndicatorStyle={styles.handleIndicator}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
        onDismiss={onClose}
        snapPoints={SNAP_POINTS}
        style={styles.sheet}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 + insets.bottom }}
        >
          <View className="flex-row items-start justify-between">
            <View>
              <Text
                className="text-[30px] tracking-[-1px]"
                style={{ color: FIELD_COLORS.ink, fontFamily: displayFont }}
              >
                {trip ? "출조 수정" : "새 출조"}
              </Text>
              <Text
                className="mt-1 text-xs tracking-[1px]"
                style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
              >
                FIELD PLAN · {trip ? "EDIT" : "NEW"}
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="닫기"
              onPress={dismiss}
              className="h-11 w-11 items-center justify-center"
            >
              <FontAwesome name="close" size={22} color={FIELD_COLORS.ink} />
            </TouchableOpacity>
          </View>

          <View className="mt-5 border-t" style={{ borderColor: FIELD_COLORS.rule }} />

          <Text className="mt-5 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
            낚시터
          </Text>
          {/* Android must own the live text value so Korean IME composition is not overwritten mid-syllable. */}
          <BottomSheetTextInput
            key={`spot-name-${androidInputRevision}`}
            accessibilityLabel="낚시터"
            defaultValue={Platform.OS === "android" ? spotName : undefined}
            value={Platform.OS === "android" ? undefined : spotName}
            onChangeText={setSpotName}
            placeholder="예: 대천항 방파제"
            placeholderTextColor={FIELD_COLORS.muted}
            className="mt-2 h-[54px] border px-4 text-base"
            style={{
              borderColor: FIELD_COLORS.rule,
              borderWidth: 1,
              color: FIELD_COLORS.ink,
              fontFamily: bodyFont,
              fontSize: 16,
              height: 54,
              includeFontPadding: false,
              lineHeight: 24,
              marginTop: 8,
              paddingHorizontal: 16,
              paddingVertical: 0,
              textAlignVertical: "center",
            }}
          />

          <View
            className="mt-3 border px-4"
            style={{
              borderColor: selectedPlace ? FIELD_COLORS.teal : FIELD_COLORS.rule,
              backgroundColor: selectedPlace ? FIELD_COLORS.tealWash : FIELD_COLORS.foam,
              paddingVertical: 14,
            }}
          >
            <View className="flex-row items-center">
              <View
                className="h-9 w-9 items-center justify-center"
                style={{
                  backgroundColor: selectedPlace ? FIELD_COLORS.teal : FIELD_COLORS.locked,
                }}
              >
                <FontAwesome
                  name="map-pin"
                  size={15}
                  color={selectedPlace ? "#FFFFFF" : FIELD_COLORS.muted}
                />
              </View>
              <View className="ml-3 min-w-0 flex-1">
                <Text
                  style={{
                    color: FIELD_COLORS.ink,
                    fontFamily: bodyExtraBoldFont,
                    fontSize: 13,
                    lineHeight: 18,
                    includeFontPadding: false,
                  }}
                >
                  {selectedPlace ? "지도 위치 연결됨" : "지도 위치가 연결되지 않았습니다"}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    marginTop: 2,
                    color: FIELD_COLORS.muted,
                    fontFamily: selectedPlace ? monoFont : bodyFont,
                    fontSize: 11,
                    lineHeight: 15,
                    includeFontPadding: false,
                  }}
                >
                  {selectedPlace
                    ? `${selectedPlace.latitude.toFixed(5)}, ${selectedPlace.longitude.toFixed(5)}`
                    : "연결하면 지도 탭에 이 출조가 표시됩니다."}
                </Text>
              </View>
            </View>
            <View className="mt-3.5 flex-row" style={{ gap: 8 }}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={
                  selectedPlace ? "출조 지도 위치 변경" : "출조 지도 위치 연결"
                }
                onPress={() => setLocationPickerVisible(true)}
                className="flex-1 items-center justify-center border"
                style={{
                  borderColor: FIELD_COLORS.teal,
                  backgroundColor: "#FFFFFF",
                  height: 42,
                }}
              >
                <Text
                  style={{
                    color: FIELD_COLORS.teal,
                    fontFamily: bodyExtraBoldFont,
                    fontSize: 12,
                    lineHeight: 16,
                    includeFontPadding: false,
                  }}
                >
                  {selectedPlace ? "지도 위치 변경" : "지도에서 장소 연결"}
                </Text>
              </TouchableOpacity>
              {selectedPlace ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="출조 지도 위치 연결 해제"
                  onPress={() => setSelectedPlace(null)}
                  className="items-center justify-center border px-4"
                  style={{
                    borderColor: FIELD_COLORS.rule,
                    backgroundColor: "#FFFFFF",
                    height: 42,
                  }}
                >
                  <Text
                    style={{
                      color: FIELD_COLORS.muted,
                      fontFamily: bodySemiBoldFont,
                      fontSize: 12,
                      lineHeight: 16,
                      includeFontPadding: false,
                    }}
                  >
                    연결 해제
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          <Text className="mt-4 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
            출조 일시
          </Text>
          <View className="mt-2 flex-row">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`출조 날짜 ${formatTripDate(scheduledAt)} 선택`}
              onPress={() => setDateTimePickerMode("date")}
              className="h-[54px] min-w-0 flex-[1.2] flex-row items-center border px-3"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <FontAwesome name="calendar" size={15} color={FIELD_COLORS.teal} />
              <Text numberOfLines={1} className="ml-2 text-[14px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                {formatTripDate(scheduledAt)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`출조 시간 ${formatTripTime(scheduledAt)} 선택`}
              onPress={() => setDateTimePickerMode("time")}
              className="ml-2 h-[54px] min-w-0 flex-1 flex-row items-center border px-3"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <FontAwesome name="clock-o" size={16} color={FIELD_COLORS.orange} />
              <Text numberOfLines={1} className="ml-2 text-[14px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
                {formatTripTime(scheduledAt)}
              </Text>
            </TouchableOpacity>
          </View>

          <View className="mt-2 flex-row">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="출조 날짜 오늘로 설정"
              onPress={() => {
                const next = new Date(scheduledAt);
                const today = new Date();
                next.setFullYear(today.getFullYear(), today.getMonth(), today.getDate());
                setScheduledAt(next);
              }}
              className="border px-3 py-2"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <Text className="text-[11px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>오늘</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="출조 일시 내일 새벽 5시로 설정"
              onPress={() => {
                const next = new Date();
                next.setDate(next.getDate() + 1);
                next.setHours(5, 0, 0, 0);
                setScheduledAt(next);
              }}
              className="ml-2 border px-3 py-2"
              style={{ borderColor: FIELD_COLORS.rule }}
            >
              <Text className="text-[11px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>내일 새벽</Text>
            </TouchableOpacity>
          </View>
          <View className="mt-2 flex-row">
            {[4, 5, 6].map((hour) => (
              <TouchableOpacity
                key={hour}
                accessibilityRole="button"
                accessibilityLabel={`출조 시간 ${pad(hour)}시로 설정`}
                onPress={() => {
                  const next = new Date(scheduledAt);
                  next.setHours(hour, 0, 0, 0);
                  setScheduledAt(next);
                }}
                className="flex-1 items-center border py-2"
                style={{
                  borderColor: scheduledAt.getHours() === hour && scheduledAt.getMinutes() === 0 ? FIELD_COLORS.teal : FIELD_COLORS.rule,
                  marginLeft: hour === 4 ? 0 : 8,
                }}
              >
                <Text className="text-[11px]" style={{ color: scheduledAt.getHours() === hour && scheduledAt.getMinutes() === 0 ? FIELD_COLORS.teal : FIELD_COLORS.muted, fontFamily: bodySemiBoldFont }}>
                  {pad(hour)}:00
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text className="mt-4 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
            메모 · 선택
          </Text>
          {/* Android keeps the live memo value native-owned for Korean IME composition. */}
          <View
            className="mt-2 border px-4 py-3"
            style={{
              borderColor: FIELD_COLORS.rule,
              borderWidth: 1,
              marginTop: 8,
              minHeight: 82,
            }}
          >
            <BottomSheetTextInput
              key={`memo-${androidInputRevision}`}
              accessibilityLabel="출조 메모"
              defaultValue={Platform.OS === "android" ? memo : undefined}
              value={Platform.OS === "android" ? undefined : memo}
              onChangeText={setMemo}
              placeholder="물때, 동행, 목표 어종 등"
              placeholderTextColor={FIELD_COLORS.muted}
              multiline
              textAlignVertical="top"
              style={{
                minHeight: 58,
                padding: 0,
                color: FIELD_COLORS.ink,
                fontFamily: bodyFont,
                fontSize: 16,
                includeFontPadding: false,
                ...(Platform.OS === "android" ? {} : { lineHeight: 22 }),
              }}
            />
          </View>

          {journalFields.length > 0 ? (
            <View className="mt-4">
              <Text lineBreakStrategyIOS="hangul-word" className="text-xs" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
                {trip?.status === "planned" ? "출조 전날까지 준비 메모를 저장하면 배지 조건에 반영돼요." : "돌아보기와 현장에서 겪은 바람·물결은 배지에 반영돼요."}
              </Text>
              {journalFields.map(({ field, label, placeholder, maxLength }) => (
                <View key={field} className="mt-3">
                  <Text className="text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>{label} · 선택</Text>
                  <BottomSheetTextInput
                    key={`${field}-${androidInputRevision}`}
                    accessibilityLabel={label}
                    defaultValue={Platform.OS === "android" ? journal[field] : undefined}
                    value={Platform.OS === "android" ? undefined : journal[field]}
                    onChangeText={(value) => setJournal((draft) => ({ ...draft, [field]: value }))}
                    placeholder={placeholder}
                    placeholderTextColor={FIELD_COLORS.muted}
                    maxLength={maxLength}
                    multiline
                    className="mt-2 border px-3 py-2"
                    style={{ minHeight: 46, borderColor: FIELD_COLORS.rule, color: FIELD_COLORS.ink, fontFamily: bodyFont }}
                  />
                </View>
              ))}
            </View>
          ) : null}

          <Text className="mt-4 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: bodySemiBoldFont }}>
            홈 커버 · 선택
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={currentCover ? "출조 커버 사진 다시 선택" : "출조 커버 사진 선택"}
            onPress={() => setCoverActionsVisible(true)}
            className="mt-2 overflow-hidden border"
            style={{ borderColor: FIELD_COLORS.rule, backgroundColor: FIELD_COLORS.foam }}
          >
            {currentCover ? (
              <View>
                <Image source={{ uri: currentCover }} style={{ width: "100%", height: 138 }} resizeMode="cover" />
                <View className="absolute bottom-3 right-3 bg-black/60 px-3 py-2">
                  <Text className="text-xs text-white" style={{ fontFamily: bodySemiBoldFont }}>사진 다시 선택</Text>
                </View>
              </View>
            ) : (
              <View className="h-24 flex-row items-center justify-center">
                <View className="h-6 w-6 items-center justify-center">
                  <PhotoActionIcon />
                </View>
                <Text className="ml-2 text-sm" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont, lineHeight: 24 }}>사진 선택</Text>
              </View>
            )}
          </TouchableOpacity>

          {formError ? (
            <Text lineBreakStrategyIOS="hangul-word" className="mt-3 text-sm" style={{ color: FIELD_COLORS.orange, fontFamily: bodyFont }}>
              {formError}
            </Text>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={trip ? "출조 수정 저장" : "새 출조 저장"}
            onPress={handleSubmit}
            disabled={isSaving}
            className="mt-5 flex-row items-center justify-center py-4"
            style={{ backgroundColor: FIELD_COLORS.teal }}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View className="flex-row items-center justify-center">
                <Text
                  className="text-base text-white"
                  style={{ fontFamily: bodyExtraBoldFont, lineHeight: 24 }}
                >
                  {trip ? "수정 저장" : "출조 추가"}
                </Text>
                <View className="ml-3 h-6 w-6 items-center justify-center">
                  <SubmitArrowIcon />
                </View>
              </View>
            )}
          </TouchableOpacity>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <TripCoverActionSheet
        hasCover={Boolean(currentCover)}
        visible={coverActionsVisible}
        onClose={() => setCoverActionsVisible(false)}
        onSelect={(image) => {
          setCoverImage(image);
          setRemoveCover(false);
        }}
        onRemove={() => {
          setCoverImage(null);
          setRemoveCover(true);
        }}
      />

      <TripLocationPickerModal
        visible={locationPickerVisible}
        placeName={spotName}
        initialPlace={selectedPlace}
        onClose={() => setLocationPickerVisible(false)}
        onConfirm={(place) => {
          setSelectedPlace(place);
          setSpotName(place.name);
          if (Platform.OS === "android") {
            setAndroidInputRevision((current) => current + 1);
          }
          setLocationPickerVisible(false);
        }}
      />

      <TripDateTimePickerModal
        visible={dateTimePickerMode !== null}
        mode={dateTimePickerMode ?? "date"}
        value={scheduledAt}
        onClose={() => setDateTimePickerMode(null)}
        onConfirm={(next) => {
          setScheduledAt(next);
          setDateTimePickerMode(null);
        }}
      />
    </>
  );
};

const styles = StyleSheet.create({
  handleIndicator: {
    backgroundColor: FIELD_COLORS.rule,
    height: 4,
    width: 48,
  },
  sheet: {
    alignSelf: "center",
    maxWidth: 520,
    width: "100%",
  },
  sheetBackground: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
});
