import { buildSavedPlaces, buildTripSpotNames, getCatchPlaceName } from "@/src/lib/savedPlaces";

describe("buildSavedPlaces", () => {
  it("장소 이름이 없는 조과는 연결된 출조의 장소로 센다", () => {
    const places = buildSavedPlaces({
      trips: [
        { id: "t1", spot_name: "대천항" },
        { id: "t2", spot_name: "대천항" },
      ],
      catches: [{ location_name: null, trip_id: "t1" }],
    });
    expect(places).toEqual([{ name: "대천항", catches: 1, trips: 2 }]);
  });

  it("조과에 자기 장소 이름이 있으면 그 이름을 쓴다", () => {
    const places = buildSavedPlaces({
      trips: [{ id: "t1", spot_name: "대천항" }],
      catches: [{ location_name: " 무창포 ", trip_id: "t1" }],
    });
    expect(places).toEqual(
      expect.arrayContaining([
        { name: "대천항", catches: 0, trips: 1 },
        { name: "무창포", catches: 1, trips: 0 },
      ]),
    );
    expect(places).toHaveLength(2);
  });

  it("장소도 출조도 없는 조과, 없는 출조를 가리키는 조과는 세지 않는다", () => {
    const places = buildSavedPlaces({
      trips: [{ id: "t1", spot_name: "  " }],
      catches: [
        { location_name: null, trip_id: null },
        { location_name: "", trip_id: "missing" },
        { location_name: null, trip_id: "t1" },
      ],
    });
    expect(places).toEqual([]);
  });

  it("기록이 많은 장소가 먼저 온다", () => {
    const places = buildSavedPlaces({
      trips: [
        { id: "t1", spot_name: "대천항" },
        { id: "t2", spot_name: "무창포" },
      ],
      catches: [
        { location_name: null, trip_id: "t2" },
        { location_name: "무창포", trip_id: null },
      ],
    });
    expect(places.map((place) => place.name)).toEqual(["무창포", "대천항"]);
  });
});

describe("getCatchPlaceName", () => {
  const tripSpotNames = buildTripSpotNames([
    { id: "t1", spot_name: " 대천항 " },
    { id: "t2", spot_name: "  " },
    { id: "t3", spot_name: null },
  ]);

  it("장소 이름이 빈 출조는 넣지 않는다", () => {
    expect([...tripSpotNames.entries()]).toEqual([["t1", "대천항"]]);
  });

  it("조과 자신의 장소 이름을 먼저 쓴다", () => {
    expect(getCatchPlaceName({ location_name: "오천항", trip_id: "t1" }, tripSpotNames)).toBe("오천항");
  });

  it("자기 이름이 없으면 연결된 출조의 장소를 쓴다", () => {
    expect(getCatchPlaceName({ location_name: null, trip_id: "t1" }, tripSpotNames)).toBe("대천항");
    expect(getCatchPlaceName({ location_name: "  ", trip_id: "t1" }, tripSpotNames)).toBe("대천항");
  });

  it("출조가 없거나 출조에 장소가 없으면 이름이 없다", () => {
    expect(getCatchPlaceName({ location_name: null, trip_id: null }, tripSpotNames)).toBeUndefined();
    expect(getCatchPlaceName({ location_name: null, trip_id: "t2" }, tripSpotNames)).toBeUndefined();
    expect(getCatchPlaceName({ location_name: null, trip_id: "nope" }, tripSpotNames)).toBeUndefined();
  });
});
