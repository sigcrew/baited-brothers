import { Image, type ImageSourcePropType, View } from "react-native";

type FieldBadgeAssetProps = {
  badgeId: string;
  unlocked: boolean;
  label?: string;
  size?: number;
  opacity?: number;
};

const BADGE_IMAGES: Record<string, ImageSourcePropType> = {
  trip_first: require("@/assets/images/badges/trip-first.png"),
  trips_5: require("@/assets/images/badges/trips-five.png"),
  trips_10: require("@/assets/images/badges/seasoned-voyage.png"),
  spots_5: require("@/assets/images/badges/five-routes.png"),
  trips_20: require("@/assets/images/badges/route-master.png"),
  field_note: require("@/assets/images/badges/field-note.png"),
  dawn_trip: require("@/assets/images/badges/dawn-trip.png"),
  night_trip: require("@/assets/images/badges/night-sea-light.png"),
  field_notes_5: require("@/assets/images/badges/note-habit.png"),
  seasons_4: require("@/assets/images/badges/four-seasons.png"),
  first_catch: require("@/assets/images/badges/first-catch.png"),
  catches_5: require("@/assets/images/badges/catches-five.png"),
  catches_10: require("@/assets/images/badges/ten-catches.png"),
  catches_20: require("@/assets/images/badges/twenty-catches.png"),
  record_catch: require("@/assets/images/badges/record-holder.png"),
  species_3: require("@/assets/images/badges/species-three.png"),
  species_10: require("@/assets/images/badges/species-ten.png"),
  species_20: require("@/assets/images/badges/sea-explorer.png"),
  species_30: require("@/assets/images/badges/sea-collector.png"),
  species_60: require("@/assets/images/badges/catalog-complete.png"),
  first_field_verified: require("@/assets/images/badges/first-field-verified.png"),
  first_measurement: require("@/assets/images/badges/first-measurement.png"),
  new_personal_best: require("@/assets/images/badges/new-personal-best.png"),
  returning_catch: require("@/assets/images/badges/returning-catch.png"),
  two_catches_one_trip: require("@/assets/images/badges/two-catches-one-trip.png"),
  empty_catch_note: require("@/assets/images/badges/empty-catch-note.png"),
  sea_conditions_note: require("@/assets/images/badges/sea-conditions-note.png"),
  spot_notes: require("@/assets/images/badges/spot-notes.png"),
  voyage_eve: require("@/assets/images/badges/voyage-eve.png"),
  voyage_reflection: require("@/assets/images/badges/voyage-reflection.png"),
  cephalopod_specimens: require("@/assets/images/badges/cephalopod-specimens.png"),
  reef_rockfish_pair: require("@/assets/images/badges/reef-rockfish-pair.png"),
  sand_flatfish_pair: require("@/assets/images/badges/sand-flatfish-pair.png"),
  silver_specimens: require("@/assets/images/badges/silver-specimens.png"),
  two_seabreams: require("@/assets/images/badges/two-seabreams.png"),
  continuous_voyages: require("@/assets/images/badges/continuous-voyages.png"),
  favorite_route: require("@/assets/images/badges/favorite-route.png"),
  new_waterway: require("@/assets/images/badges/new-waterway.png"),
  return_to_sea: require("@/assets/images/badges/return-to-sea.png"),
  two_coasts: require("@/assets/images/badges/two-coasts.png"),
};

export const getBadgeImageSource = (badgeId: string) =>
  BADGE_IMAGES[badgeId] ?? BADGE_IMAGES.first_catch;

export const FieldBadgeAsset = ({ badgeId, unlocked, label, size = 142, opacity = 1 }: FieldBadgeAssetProps) => {
  const source = getBadgeImageSource(badgeId);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Image
        source={source}
        resizeMode="contain"
        accessibilityRole="image"
        accessibilityLabel={`${label ?? badgeId} 배지${unlocked ? " 획득" : " 잠김"}`}
        style={{ width: size, height: size, opacity: unlocked ? opacity : 0.18 }}
      />
    </View>
  );
};
