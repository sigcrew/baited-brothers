import { buildBadgeRows } from "@/src/lib/badgeSections";

const catalog = ["a", "b", "c", "d", "e"].map((id) => ({ id }));
const unlockedIds = (ids: string[]) => (badge: { id: string }) => ids.includes(badge.id);

describe("buildBadgeRows", () => {
  it("획득한 배지를 먼저, 잠긴 배지를 뒤에 두고 구역 안에서는 카탈로그 순서를 지킨다", () => {
    const rows = buildBadgeRows(catalog, unlockedIds(["d", "b"]));
    expect(rows.map((row) => (row.type === "header" ? `${row.kind}:${row.order}:${row.count}` : row.cells.map((cell) => cell?.badge.id ?? "-").join("")))).toEqual([
      "earned:1:2",
      "bd",
      "locked:2:3",
      "ac",
      "e-",
    ]);
  });

  it("index는 카탈로그에서의 자리를 그대로 든다", () => {
    const rows = buildBadgeRows(catalog, unlockedIds(["d"]));
    const earnedRow = rows[1];
    expect(earnedRow.type === "row" && earnedRow.cells[0].index).toBe(3);
  });

  it("비어 있는 구역은 머리말도 만들지 않고, 남은 구역이 01이 된다", () => {
    const none = buildBadgeRows(catalog, () => false);
    expect(none.filter((row) => row.type === "header")).toEqual([
      { type: "header", key: "header:locked", kind: "locked", order: 1, count: 5 },
    ]);
    const all = buildBadgeRows(catalog, () => true);
    expect(all.filter((row) => row.type === "header")).toEqual([
      { type: "header", key: "header:earned", kind: "earned", order: 1, count: 5 },
    ]);
  });

  it("빈 카탈로그는 빈 목록", () => {
    expect(buildBadgeRows([], () => true)).toEqual([]);
  });
});
