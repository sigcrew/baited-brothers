import type { ImageSourcePropType } from "react-native";

import { FIELD_COLORS } from "@/src/theme/fieldJournal";

/**
 * 공유 카드 테마. 가격·판매 기간은 서버(card_themes)에 있고, 여기에는 생김새만 둔다.
 * 서버에 없는 id는 상점에 나오지 않고, 여기 없는 id는 기본(dawn)으로 그린다.
 */
export type CardThemeId = "dawn" | "harbor" | "night" | "rock" | "pirate" | "gyotaku" | "winter" | "honor";

export type CardThemeDecoration = "none" | "stars" | "snow" | "treasure";

export type CardThemeStyle = {
  id: CardThemeId;
  /** 카드 바탕 종이 */
  paper: string;
  /** 종이 질감 투명도(0이면 질감 없음) */
  textureOpacity: number;
  /** 글자·바깥 테두리 */
  ink: string;
  /** 안쪽 테두리·가는 선·영문 라벨 */
  rule: string;
  /** 수치·도장·가장 많이 잡은 달 */
  accent: string;
  /** 사진 칸 바탕(사진이 없거나 늦게 뜰 때) */
  photoBackdrop: string;
  /** 사진 칸에 깔 사진. null이면 art가 정한 그림(없으면 어탁)을 그린다. */
  photo: ImageSourcePropType | null;
  /** 사진 대신 그릴 그림 */
  art?: "inkFish" | "treasureMap";
  /** 사진의 어느 부분을 보여 줄지(위·가운데·아래) */
  photoAlign: "top" | "center" | "bottom";
  /** 사진 위 덮개 색 */
  photoOverlay: string;
  /** 사진 위 큰 글자 색 */
  photoText: string;
  /** 사진 위 글자 그림자: 밝은 글자는 어두운 그림자, 어두운 글자는 흰 번짐 */
  photoTextGlow: "dark" | "light" | "none";
  /** QR 바탕 */
  qrBackground: string;
  /** QR 점. 어두운 테마에서도 찍히도록 늘 짙은 색이어야 한다. */
  qrInk: string;
  decoration: CardThemeDecoration;
  /** 카드 전체 배경 그림 */
  backdrop?: "parchment" | "stars" | "snow";
  /** 카드 가장자리를 그을린 듯 어둡게(양피지). null이면 없음. */
  edgeBurn?: string | null;
  /** 안쪽 테두리를 밧줄처럼 점선으로 */
  ropeFrame?: boolean;
  /** 최대어 도장: 테두리 도장 또는 붉은 밀랍 봉인 */
  stampStyle?: "outline" | "wax";
};

const DAWN_PHOTO = require("@/assets/images/design/first-trip-cover-v1.png");
const HARBOR_PHOTO = require("@/assets/images/design/daecheon-harbor-hero-v2.png");

export const CARD_THEMES: Record<CardThemeId, CardThemeStyle> = {
  dawn: {
    id: "dawn",
    paper: FIELD_COLORS.cream,
    textureOpacity: 0.24,
    ink: FIELD_COLORS.ink,
    rule: FIELD_COLORS.teal,
    accent: FIELD_COLORS.orange,
    photoBackdrop: FIELD_COLORS.photo,
    photo: DAWN_PHOTO,
    photoAlign: "center",
    photoOverlay: "rgba(11,39,48,0.22)",
    photoText: FIELD_COLORS.cream,
    photoTextGlow: "dark",
    qrBackground: FIELD_COLORS.creamLight,
    qrInk: FIELD_COLORS.ink,
    decoration: "none",
  },
  harbor: {
    id: "harbor",
    paper: "#F2F6F4",
    textureOpacity: 0.16,
    ink: "#123B3A",
    rule: FIELD_COLORS.teal,
    accent: FIELD_COLORS.orange,
    photoBackdrop: FIELD_COLORS.photo,
    photo: HARBOR_PHOTO,
    photoAlign: "center",
    photoOverlay: "rgba(18,59,58,0.2)",
    photoText: "#FFFFFF",
    photoTextGlow: "dark",
    qrBackground: "#FFFFFF",
    qrInk: "#123B3A",
    decoration: "none",
  },
  night: {
    id: "night",
    paper: "#0F2233",
    textureOpacity: 0.08,
    ink: "#F1E9D6",
    rule: "#5F9AA8",
    accent: "#FFB347",
    photoBackdrop: "#081521",
    photo: DAWN_PHOTO,
    photoAlign: "center",
    photoOverlay: "rgba(4,14,28,0.62)",
    photoText: "#F1E9D6",
    photoTextGlow: "dark",
    qrBackground: "#F1E9D6",
    qrInk: "#0F2233",
    decoration: "stars",
    backdrop: "stars",
  },
  rock: {
    id: "rock",
    paper: "#E6E3DC",
    textureOpacity: 0.34,
    ink: "#2A2E31",
    rule: "#69737A",
    accent: "#C8462B",
    photoBackdrop: "#9EA3A3",
    photo: DAWN_PHOTO,
    photoAlign: "bottom",
    photoOverlay: "rgba(42,46,49,0.18)",
    photoText: "#F4F1EA",
    photoTextGlow: "dark",
    qrBackground: "#F4F1EA",
    qrInk: "#2A2E31",
    decoration: "none",
  },
  pirate: {
    id: "pirate",
    // 오래된 보물 지도: 누렇게 바랜 양피지, 그을린 갈색 잉크, 붉은 X 표시
    paper: "#E6CF9E",
    textureOpacity: 0.5,
    ink: "#3A2213",
    rule: "#8B5A2B",
    accent: "#A3161A",
    photoBackdrop: "#E9D3A0",
    photo: null,
    art: "treasureMap",
    photoAlign: "center",
    photoOverlay: "transparent",
    photoText: "#3A2213",
    photoTextGlow: "light",
    qrBackground: "#F3E2B8",
    qrInk: "#3A2213",
    decoration: "none",
    backdrop: "parchment",
    ropeFrame: true,
    stampStyle: "wax",
  },
  gyotaku: {
    id: "gyotaku",
    paper: "#F3ECD9",
    textureOpacity: 0.42,
    ink: "#1B1A17",
    rule: "#8A7C62",
    accent: "#B3261E",
    photoBackdrop: "#EDE4CC",
    photo: null,
    photoAlign: "center",
    photoOverlay: "transparent",
    photoText: "#1B1A17",
    photoTextGlow: "none",
    qrBackground: "#FBF7EC",
    qrInk: "#1B1A17",
    decoration: "none",
  },
  winter: {
    id: "winter",
    paper: "#EEF4F7",
    textureOpacity: 0.12,
    ink: "#12324A",
    rule: "#5C93B2",
    accent: "#D6453D",
    photoBackdrop: "#C9DCE6",
    photo: DAWN_PHOTO,
    photoAlign: "top",
    photoOverlay: "rgba(205,226,238,0.28)",
    photoText: "#12324A",
    photoTextGlow: "light",
    qrBackground: "#FFFFFF",
    qrInk: "#12324A",
    decoration: "snow",
    backdrop: "snow",
  },
  honor: {
    id: "honor",
    paper: "#15191D",
    textureOpacity: 0.1,
    ink: "#F3E7C4",
    rule: "#C9A24B",
    accent: "#E2B84F",
    photoBackdrop: "#0D1013",
    photo: DAWN_PHOTO,
    photoAlign: "center",
    photoOverlay: "rgba(13,16,19,0.5)",
    photoText: "#F3E7C4",
    photoTextGlow: "dark",
    qrBackground: "#F3E7C4",
    qrInk: "#15191D",
    decoration: "none",
  },
};

export const DEFAULT_CARD_THEME_ID: CardThemeId = "dawn";

export const isCardThemeId = (value: string | null | undefined): value is CardThemeId =>
  Boolean(value && value in CARD_THEMES);

export const getCardTheme = (id: string | null | undefined): CardThemeStyle =>
  isCardThemeId(id) ? CARD_THEMES[id] : CARD_THEMES[DEFAULT_CARD_THEME_ID];

/** 별·눈 장식 위치(카드마다 같은 자리에 찍히도록 고정값). 0~1 비율. */
/** 보물 지도 장식: 왼쪽 아래에서 X까지 이어지는 점선 항로(0~1 비율). */
export const TREASURE_ROUTE: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0.06, y: 0.92 }, { x: 0.12, y: 0.86 }, { x: 0.19, y: 0.82 }, { x: 0.27, y: 0.8 },
  { x: 0.35, y: 0.79 }, { x: 0.42, y: 0.75 }, { x: 0.47, y: 0.69 }, { x: 0.52, y: 0.63 },
  { x: 0.58, y: 0.58 }, { x: 0.64, y: 0.55 },
];
export const TREASURE_MARK = { x: 0.72, y: 0.5 };

export const DECORATION_DOTS: ReadonlyArray<{ x: number; y: number; r: number }> = [
  // 사진 칸 왼쪽 위에는 연도·제목이 앉으니 오른쪽과 아래쪽에만 찍는다.
  { x: 0.66, y: 0.08, r: 1.5 }, { x: 0.78, y: 0.2, r: 1 }, { x: 0.9, y: 0.06, r: 1.3 },
  { x: 0.72, y: 0.36, r: 1.1 }, { x: 0.86, y: 0.44, r: 1.6 }, { x: 0.95, y: 0.3, r: 0.9 },
  { x: 0.62, y: 0.52, r: 1.2 }, { x: 0.1, y: 0.7, r: 1.2 }, { x: 0.3, y: 0.66, r: 1 },
  { x: 0.48, y: 0.74, r: 1.4 }, { x: 0.2, y: 0.84, r: 0.9 }, { x: 0.4, y: 0.9, r: 1.1 },
];
