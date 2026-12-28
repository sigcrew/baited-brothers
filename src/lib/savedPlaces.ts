export type SavedPlace = { name: string; catches: number; trips: number };

type PlaceCatch = { location_name: string | null; trip_id: string | null };
type PlaceTrip = { id: string; spot_name: string | null };

/** 출조 id → 출조 장소 이름. 장소 이름이 빈 출조는 넣지 않는다. */
export const buildTripSpotNames = (trips: PlaceTrip[]): Map<string, string> => {
  const tripSpotNames = new Map<string, string>();
  for (const trip of trips) {
    const name = trip.spot_name?.trim();
    if (name) tripSpotNames.set(trip.id, name);
  }
  return tripSpotNames;
};

/** 조과의 장소 이름. 자기 이름이 없으면 연결된 출조의 장소를 쓴다. */
export const getCatchPlaceName = (
  item: PlaceCatch,
  tripSpotNames: ReadonlyMap<string, string>,
): string | undefined =>
  item.location_name?.trim() ||
  (item.trip_id ? tripSpotNames.get(item.trip_id) : undefined);

/**
 * 출조와 조과에 남긴 장소를 이름별로 모은다.
 * 출조 안에서 기록한 조과는 자기 장소 이름이 비어 있는 경우가 많아서,
 * 그럴 때는 지도와 같이 연결된 출조의 장소로 센다.
 */
export const buildSavedPlaces = ({
  catches,
  trips,
}: {
  catches: PlaceCatch[];
  trips: PlaceTrip[];
}): SavedPlace[] => {
  const tripSpotNames = buildTripSpotNames(trips);

  const counts = new Map<string, SavedPlace>();
  const placeOf = (name: string) => {
    const current = counts.get(name) ?? { name, catches: 0, trips: 0 };
    counts.set(name, current);
    return current;
  };

  for (const item of catches) {
    const name = getCatchPlaceName(item, tripSpotNames);
    if (!name) continue;
    placeOf(name).catches += 1;
  }
  for (const name of tripSpotNames.values()) {
    placeOf(name).trips += 1;
  }

  return [...counts.values()].sort(
    (a, b) => b.catches + b.trips - (a.catches + a.trips),
  );
};
