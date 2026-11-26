/**
 * 앱 전체가 쓰는 색. 화면·공유 카드·배지 모두 여기 값만 쓴다.
 * - 청록(teal): 누르는 것, 주황(orange): 날짜·수치·경고, 잉크(ink): 글자와 테두리
 * - 크림(cream): 조과·결산 카드 같은 "기록물"의 종이 바탕
 */
export const FIELD_COLORS = {
  foam: "#F4F7F6",
  paper: "#FFFFFF",
  cream: "#F7F3E8",
  creamLight: "#FFFDF5",
  ink: "#0B2730",
  teal: "#17766D",
  tealWash: "#EAF4F1",
  rule: "#CBD8D8",
  orange: "#E95A28",
  orangeWash: "#FFF0E9",
  red: "#D32F2F",
  muted: "#70878C",
  faint: "#9CB0B3",
  inactive: "#4B5D61",
  locked: "#DDE5E5",
  photo: "#DCE8E7",
} as const;

export const monoFont = "SpaceMono";
export const displayFont = "BlackHanSans";
export const dateNumberFont = "Anton";
export const dateKoreanFont = "DoHyeon";
export const bodyFont = "NotoSansKR";
export const bodySemiBoldFont = "NotoSansKR_600SemiBold";
export const bodyExtraBoldFont = "NotoSansKR_800ExtraBold";

/**
 * Anton 숫자는 글리프가 글자 상자보다 높아서 lineHeight를 크기와 비슷하게 주면 윗부분이 잘린다.
 * 홈·일지 날짜와 같은 비율(약 1.3배)과 위 여백을 준다.
 */
export const antonNumberStyle = (fontSize: number) => ({
  fontFamily: dateNumberFont,
  fontSize,
  lineHeight: Math.round(fontSize * 1.3),
  paddingTop: 2,
});
