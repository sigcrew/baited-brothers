import React, { act } from "react";
import { Image, StyleSheet } from "react-native";
import TestRenderer from "react-test-renderer";

import { ShareCatchCard } from "@/components/share/ShareCatchCard";
import { YearStatsShareCard } from "@/components/share/YearStatsShareCard";
import { ThemedPhoto } from "@/components/share/ThemedPhoto";
import { computeYearStats } from "@/src/lib/yearStats";

const item = {
  id: "art-check",
  imageSource: { uri: "https://example.com/catch.png" },
  fishName: "넙치",
  scientificName: "Paralichthys olivaceus",
  sizeCm: 42,
  caughtAt: "2026-11-27T00:00:00Z",
  regionLabel: "충남",
  verificationStatus: "verified" as const,
};

it.each([
  ["year", <YearStatsShareCard stats={computeYearStats([], [], 2026)} width={360} themeId="pirate" />],
  ["catch", <ShareCatchCard item={item} width={360} showRegion themeId="pirate" />],
] as const)("pirate %s card fits its own paper artwork across the full card", async (_kind, element) => {
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => { renderer = TestRenderer.create(element); });
  try {
    const paper = renderer.root.findAllByType(Image)[0];
    expect(paper.props.resizeMode).toBe("cover");
    expect(StyleSheet.flatten(paper.props.style)).toMatchObject({ width: "100%", height: "100%" });
  } finally {
    await act(async () => renderer.unmount());
  }
});

it.each([{ topSpecies: [] }, { topSpecies: [{ key: "a", name: "넙치", fishId: null, sortOrder: null, count: 1 }] }])(
  "keeps the illustration frame at 4:3 regardless of the top catch row (%j)",
  async ({ topSpecies }) => {
    const stats = { ...computeYearStats([], [], 2026), topSpecies };
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<YearStatsShareCard stats={stats} width={360} themeId="pirate" />);
    });
    try {
      const frame = renderer.root.findByType(ThemedPhoto).parent;
      expect(StyleSheet.flatten(frame?.props.style)).toMatchObject({ aspectRatio: 4 / 3 });
    } finally {
      await act(async () => renderer.unmount());
    }
  },
);
