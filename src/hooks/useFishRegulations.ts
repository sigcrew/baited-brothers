import { useMemo } from "react";

import { useFishes, type Fish } from "@/src/hooks/useFishes";
import {
  closedSeasonState,
  isEffective,
  minimumSizeCm,
  type ClosedSeasonState,
  type FishRegulation,
} from "@/src/lib/fishRegulations";
import { createSharedResource } from "@/src/lib/sharedResource";
import { supabase } from "@/src/lib/supabase";

const EMPTY_REGULATIONS: FishRegulation[] = [];

// 규정은 1년에 한두 번 바뀌는 공개 데이터라 로그인과 상관없이 한 번 받아 오래 쓴다.
export const regulationsResource = createSharedResource<FishRegulation[]>({
  name: "fish-regulations",
  staleAfterMs: 6 * 60 * 60 * 1_000,
  load: async () => {
    const { data, error } = await supabase
      .from("fish_regulations")
      .select("*")
      .order("fish_id", { ascending: true });
    if (error) throw error;
    return (data ?? []) as FishRegulation[];
  },
});

export const useFishRegulations = () => {
  const { data, isLoading, error, refetch } = regulationsResource.useSharedResource("all", EMPTY_REGULATIONS);
  const regulations = useMemo(() => data.filter((regulation) => isEffective(regulation)), [data]);
  return { regulations, isLoading, error, refetch };
};

export type ClosedSeasonEntry = {
  fish: Fish;
  regulation: FishRegulation;
  state: ClosedSeasonState;
};

export type SizeLimitEntry = {
  fish: Fish;
  regulation: FishRegulation;
  minSizeCm: number | null;
};

/** 다가오는 금어기로 보여 줄 범위(일). */
export const UPCOMING_WINDOW_DAYS = 45;

/**
 * 금어기 달력·홈 배너가 함께 쓰는 요약. 도감 60종 순서를 따른다.
 */
export const useRegulationSummary = () => {
  const { regulations, isLoading, error, refetch } = useFishRegulations();
  const { fishes } = useFishes(null);

  return useMemo(() => {
    const fishById = new Map(fishes.map((fish) => [fish.id, fish]));
    const bySort = (a: { fish: Fish }, b: { fish: Fish }) =>
      (a.fish.catalog_sort_order ?? 999) - (b.fish.catalog_sort_order ?? 999);

    const seasons: ClosedSeasonEntry[] = [];
    const sizes: SizeLimitEntry[] = [];
    for (const regulation of regulations) {
      const fish = fishById.get(regulation.fish_id);
      if (!fish) continue;
      const state = closedSeasonState(regulation);
      if (state) seasons.push({ fish, regulation, state });
      if (regulation.regulation_type === "minimum_size" || regulation.regulation_type === "minimum_weight") {
        sizes.push({ fish, regulation, minSizeCm: minimumSizeCm(regulation) });
      }
    }
    seasons.sort(bySort);
    sizes.sort(bySort);

    const closedNow = seasons
      .filter((entry) => entry.state.kind === "closed")
      .sort((a, b) =>
        a.state.kind === "closed" && b.state.kind === "closed" ? a.state.endsInDays - b.state.endsInDays : 0,
      );
    const upcoming = seasons
      .filter((entry) => entry.state.kind === "open" && entry.state.startsInDays <= UPCOMING_WINDOW_DAYS)
      .sort((a, b) =>
        a.state.kind === "open" && b.state.kind === "open" ? a.state.startsInDays - b.state.startsInDays : 0,
      );

    return {
      regulations,
      seasons,
      sizes,
      closedNow,
      upcoming,
      /** 다음에 시작하는 금어기(범위와 상관없이 가장 가까운 것). */
      nextUp: seasons
        .filter((entry) => entry.state.kind === "open")
        .sort((a, b) =>
          a.state.kind === "open" && b.state.kind === "open" ? a.state.startsInDays - b.state.startsInDays : 0,
        )[0] ?? null,
      isLoading,
      error,
      refetch,
    };
  }, [error, fishes, isLoading, refetch, regulations]);
};

/** 한 어종의 규정만. 조과 기록의 방생 판정용. */
export const regulationsForFish = (regulations: readonly FishRegulation[], fishId: string | null | undefined) =>
  fishId ? regulations.filter((regulation) => regulation.fish_id === fishId) : [];
