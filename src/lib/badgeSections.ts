export type BadgeCell<T> = { badge: T; index: number };

export type BadgeListRow<T> =
  | { type: "header"; key: string; kind: "earned" | "locked"; order: number; count: number }
  | { type: "row"; key: string; cells: [BadgeCell<T>, BadgeCell<T> | null] };

/**
 * 배지 목록을 "획득한 배지" → "잠긴 배지" 두 구역의 2열 행으로 만든다.
 * 구역 안에서는 카탈로그 순서를 지키고, index는 카탈로그에서의 자리(MRK 번호)를 그대로 든다.
 * 비어 있는 구역은 머리말도 만들지 않는다.
 */
export const buildBadgeRows = <T extends { id: string }>(
  catalog: readonly T[],
  isUnlocked: (badge: T) => boolean,
): BadgeListRow<T>[] => {
  const cells = catalog.map((badge, index) => ({ badge, index }));
  const groups = [
    { kind: "earned" as const, cells: cells.filter((cell) => isUnlocked(cell.badge)) },
    { kind: "locked" as const, cells: cells.filter((cell) => !isUnlocked(cell.badge)) },
  ].filter((group) => group.cells.length > 0);

  return groups.flatMap((group, groupIndex): BadgeListRow<T>[] => {
    const rows: BadgeListRow<T>[] = [
      { type: "header", key: `header:${group.kind}`, kind: group.kind, order: groupIndex + 1, count: group.cells.length },
    ];
    for (let start = 0; start < group.cells.length; start += 2) {
      const first = group.cells[start];
      rows.push({ type: "row", key: `row:${first.badge.id}`, cells: [first, group.cells[start + 1] ?? null] });
    }
    return rows;
  });
};
