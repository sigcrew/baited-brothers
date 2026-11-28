import { Image, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import type { ShareCardImageEvents } from "@/components/share/useShareCardImages";
import type { CardThemeStyle } from "@/src/theme/cardThemes";

const PAPER_TEXTURE = require("@/assets/images/design/catch-card-paper-texture.png");

export const CardPaper = ({ theme, imageEvents }: { theme: CardThemeStyle; imageEvents?: ShareCardImageEvents }) => (
  <Image
    {...imageEvents?.("paper")}
    source={theme.paperImage ?? PAPER_TEXTURE}
    resizeMode={theme.paperImage ? "cover" : "repeat"}
    style={{
      position: "absolute",
      top: 0,
      left: 0,
      width: theme.paperImage ? "100%" : "112%",
      height: theme.paperImage ? "100%" : "112%",
      opacity: theme.paperImage ? 1 : theme.textureOpacity,
    }}
  />
);

// 카드마다 같은 자리에 찍히도록 고정한 점(0~1 비율)
const SCATTER: ReadonlyArray<[number, number, number]> = [
  [0.06, 0.04, 1.2], [0.18, 0.11, 0.8], [0.31, 0.03, 1], [0.47, 0.07, 0.7], [0.58, 0.02, 1.1], [0.73, 0.06, 0.8],
  [0.88, 0.03, 1.3], [0.95, 0.12, 0.7], [0.03, 0.22, 0.9], [0.97, 0.26, 1], [0.02, 0.41, 0.7], [0.98, 0.44, 1.1],
  [0.03, 0.58, 1], [0.97, 0.62, 0.8], [0.02, 0.76, 1.2], [0.98, 0.8, 0.9], [0.05, 0.93, 0.8], [0.16, 0.97, 1.1],
  [0.29, 0.94, 0.7], [0.43, 0.98, 1], [0.57, 0.95, 0.8], [0.7, 0.98, 1.2], [0.84, 0.95, 0.7], [0.94, 0.97, 1],
];

/**
 * 테마에 맞춘 카드 전체 배경. 종이 질감 위, 내용 아래에 깔린다.
 * 내용과 겹치지 않도록 가장자리 위주로 그리고 아주 옅게 둔다.
 */
export const CardBackdrop = ({ theme }: { theme: CardThemeStyle }) => {
  if (theme.backdrop === "stars" || theme.backdrop === "snow") {
    const snow = theme.backdrop === "snow";
    return (
      <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
        <Svg width="100%" height="100%" viewBox="0 0 360 511" preserveAspectRatio="none">
          {/* 글자와 겹치지 않도록 카드 양옆 가장자리에만 */}
          {SCATTER.filter(([x]) => x < 0.05 || x > 0.95).map(([x, y, r], index) => (
            <Circle
              key={index}
              cx={x * 360}
              cy={y * 511}
              r={r * (snow ? 1.8 : 1.1)}
              fill={snow ? "#9CC3D8" : "#FFE6A8"}
              opacity={snow ? 0.55 : 0.7}
            />
          ))}
        </Svg>
      </View>
    );
  }

  return null;
};
