import { Platform } from "react-native";
import type FontAwesome from "@expo/vector-icons/FontAwesome";
import { evaluateCoastalSelection, isKoreaCoordinate } from "@/src/lib/coastalSelection";
import { countDistinctMapCoordinates } from "@/src/lib/mapClustering";
import { isTripOverdue } from "@/src/lib/tripSchedule";
import type { UserCatch } from "@/src/hooks/useUserCatches";
import type { FishingTrip } from "@/src/hooks/useFishingTrips";
import { TAB_BAR_HEIGHT } from "@/src/theme/tabBar";
import type { FavoriteFishingSpot } from "@/src/hooks/useFavoriteFishingSpots";

/** 지도 탭이 다루는 모든 지점. 조과·출조·즐겨찾기와 임시 지점(현재 위치, 수동 선택). */
export type MapEntry = {
  id: string;
  kind: "catch" | "trip" | "favorite" | "current" | "selected";
  latitude: number;
  longitude: number;
  name: string;
  shouldReverseGeocode: boolean;
  fishId?: string;
  recordId?: string;
  recordedAt?: string;
  detailName?: string;
  /** 사진 위치가 없어 출조 장소에 놓인 조과. 목록에서 "출조 장소 기준"으로 표시한다. */
  placedByTrip?: boolean;
};

export type MapFilter = "all" | "favorite" | "trip" | "catch";

export const MAP_FILTERS: { key: MapFilter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "favorite", label: "즐겨찾기" },
  { key: "trip", label: "출조" },
  { key: "catch", label: "조과" },
];

export const MAP_LAYOUT = {
  headerHeight: 50,
  filterRowHeight: Platform.OS === "android" ? 34 : 36,
  filterHorizontalPadding: Platform.OS === "android" ? 12 : 14,
  filterCountHeight: Platform.OS === "android" ? 18 : 20,
  favoriteRowHeight: 32,
  tabBarHeight: TAB_BAR_HEIGHT,
  infoSheetSnapPoints: ["24%", "42%", "72%"],
} as const;

/** 같은 지점으로 취급하는 좌표 오차(약 1m). */
export const SAME_COORDINATE_EPSILON = 0.00001;

export const haveSameCoordinate = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) =>
  Math.abs(a.latitude - b.latitude) <= SAME_COORDINATE_EPSILON &&
  Math.abs(a.longitude - b.longitude) <= SAME_COORDINATE_EPSILON;

const radians = (value: number) => (value * Math.PI) / 180;

export const distanceKm = (
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
) => {
  const latDelta = radians(b.latitude - a.latitude);
  const lngDelta = radians(b.longitude - a.longitude);
  const value =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
};

const isMappableCoastalPoint = (latitude: number, longitude: number) =>
  isKoreaCoordinate(latitude, longitude) && evaluateCoastalSelection(latitude, longitude).allowed;

/** 조과·출조·즐겨찾기를 지도 엔트리로 합친다. 내륙·국외 좌표는 지도에서 뺀다. */
export const buildMapEntries = ({
  catches,
  trips,
  favoriteSpots,
  currentEntry,
  now = new Date(),
}: {
  catches: UserCatch[];
  trips: FishingTrip[];
  favoriteSpots: FavoriteFishingSpot[];
  currentEntry: MapEntry | null;
  /** 예정일이 지났는지 판단하는 기준 시각. */
  now?: Date;
}): MapEntry[] => {
  // 사진 위치가 없는 조과라도 출조에 연결돼 있으면 그 출조 장소에 놓는다. 그래야
  // 출조 시트의 "조과 N"과 기록 목록에 잡히고, 지도에서도 그 자리에 보인다.
  const tripPlaces = new Map<string, { latitude: number; longitude: number; name: string }>();
  for (const trip of trips) {
    if (trip.spot_lat == null || trip.spot_lng == null) continue;
    const latitude = Number(trip.spot_lat);
    const longitude = Number(trip.spot_lng);
    if (!isMappableCoastalPoint(latitude, longitude)) continue;
    tripPlaces.set(trip.id, { latitude, longitude, name: trip.spot_name });
  }
  const catchEntries = catches.flatMap((item): MapEntry[] => {
    const ownPoint =
      item.location_lat != null && item.location_lng != null
        ? { latitude: Number(item.location_lat), longitude: Number(item.location_lng) }
        : null;
    const tripPlace = item.trip_id ? tripPlaces.get(item.trip_id) : undefined;
    const placedByTrip = !(ownPoint && isMappableCoastalPoint(ownPoint.latitude, ownPoint.longitude)) && Boolean(tripPlace);
    const point = placedByTrip ? tripPlace! : ownPoint;
    if (!point || !isMappableCoastalPoint(point.latitude, point.longitude)) return [];
    const { latitude, longitude } = point;
    return [{
      id: `catch:${item.id}`,
      kind: "catch",
      latitude,
      longitude,
      name:
        (placedByTrip ? tripPlace?.name : item.location_name?.trim()) ||
        item.fish?.name_ko ||
        item.custom_species_name ||
        "조과 기록",
      shouldReverseGeocode: !placedByTrip && !item.location_name?.trim(),
      placedByTrip,
      fishId: item.fish_id ?? undefined,
      recordId: item.id,
      recordedAt: item.caught_at,
      detailName:
        item.fish?.name_ko ||
        item.fish?.name ||
        item.custom_species_name ||
        "어종 미확인",
    }];
  });
  const tripEntries = trips.flatMap((trip): MapEntry[] => {
    if (trip.spot_lat == null || trip.spot_lng == null) return [];
    const latitude = Number(trip.spot_lat);
    const longitude = Number(trip.spot_lng);
    if (!isMappableCoastalPoint(latitude, longitude)) return [];
    return [{
      id: `trip:${trip.id}`,
      kind: "trip",
      latitude,
      longitude,
      name: trip.spot_name,
      shouldReverseGeocode: false,
      recordId: trip.id,
      recordedAt: trip.scheduled_at,
      // 예정일이 지난 예정 출조는 일지·홈과 같이 "예정일 지남"으로 보여 준다.
      detailName:
        trip.status === "planned"
          ? isTripOverdue(trip.scheduled_at, now) ? "예정일 지남" : "출조 예정"
          : trip.status === "done" ? "출조 완료" : "출조 취소",
    }];
  });
  const favoriteEntries = favoriteSpots.map((spot): MapEntry => ({
    id: `favorite:${spot.id}`,
    kind: "favorite",
    latitude: Number(spot.latitude),
    longitude: Number(spot.longitude),
    name: spot.name,
    shouldReverseGeocode: false,
  }));
  return currentEntry
    ? [currentEntry, ...favoriteEntries, ...catchEntries, ...tripEntries]
    : [...favoriteEntries, ...catchEntries, ...tripEntries];
};

/** 필터 칩에 보이는 "장소 수"(같은 좌표는 하나로). */
export const countFilterPlaces = (entries: MapEntry[]): Record<MapFilter, number> => {
  const countable = entries.filter((entry) => entry.kind !== "current" && entry.kind !== "selected");
  const countPlaces = (items: MapEntry[]) => countDistinctMapCoordinates(items, SAME_COORDINATE_EPSILON);
  return {
    all: countPlaces(countable),
    favorite: countPlaces(countable.filter((entry) => entry.kind === "favorite")),
    trip: countPlaces(countable.filter((entry) => entry.kind === "trip")),
    catch: countPlaces(countable.filter((entry) => entry.kind === "catch")),
  };
};

export const filterVisibleEntries = (
  entries: MapEntry[],
  activeFilter: MapFilter,
  selectedId: string | null,
  isFavoriteCoordinate: (latitude: number, longitude: number) => boolean,
) =>
  entries.filter((entry) =>
    activeFilter === "all" ||
    entry.kind === activeFilter ||
    (activeFilter === "favorite" &&
      (entry.kind === "catch" || entry.kind === "trip") &&
      isFavoriteCoordinate(entry.latitude, entry.longitude)) ||
    entry.id === selectedId ||
    entry.kind === "current" ||
    entry.kind === "selected",
  );

// ---- 표시 포맷터. 조석·예보는 한국 연안 기준이므로 기기 시간대와 무관하게 KST.

export const formatClock = (value?: string | null) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
};

export const formatObservedAgo = (value?: string | null, now = Date.now()) => {
  if (!value) return "관측 시각 미제공";
  const minutes = Math.max(0, Math.round((now - new Date(value).getTime()) / 60_000));
  if (minutes < 60) return `${minutes}분 전`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}시간 전` : `${Math.round(hours / 24)}일 전`;
};

const kstDayIndex = (ms: number) => Math.floor((ms + 9 * 3_600_000) / 86_400_000);

export const formatTimelineClock = (value: string, now = Date.now()) => {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return "-";
  const dayDiff = kstDayIndex(ms) - kstDayIndex(now);
  const hour = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(new Date(ms)).replace(/\D/g, "");
  const prefix = dayDiff === 0 ? "" : dayDiff === 1 ? "내일 " : dayDiff === 2 ? "모레 " : `${dayDiff}일 뒤 `;
  return `${prefix}${hour.padStart(2, "0")}:00`;
};

/**
 * 지난 시간대 예보를 뺀다. 오래된 캐시가 먼저 보일 때 "-23일 뒤" 같은 칸이 나오지 않게,
 * 지금 시각이 속한 한 시간부터만 남긴다.
 */
export const upcomingForecasts = <T extends { forecastAt: string }>(timeline: readonly T[], now = Date.now()) => {
  const currentHourStart = Math.floor(now / 3_600_000) * 3_600_000;
  return timeline.filter((forecast) => {
    const ms = Date.parse(forecast.forecastAt);
    return Number.isFinite(ms) && ms >= currentHourStart;
  });
};

export const formatRecordDate = (value?: string) => {
  if (!value) return "날짜 미기록";
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
};

export const weatherIconName = (condition?: string): keyof typeof FontAwesome.glyphMap => {
  switch (condition) {
    case "clear":
      return "sun-o";
    case "partly-cloudy":
    case "cloudy":
      return "cloud";
    case "snow":
      return "snowflake-o";
    case "rain-snow":
    case "rain":
    case "shower":
      return "umbrella";
    default:
      return "cloud";
  }
};
