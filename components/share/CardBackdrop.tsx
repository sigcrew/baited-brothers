import { View } from "react-native";
import Svg, { Circle, Defs, G, Line, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import type { CardThemeStyle } from "@/src/theme/cardThemes";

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
  if (theme.backdrop === "parchment") {
    return (
      <View pointerEvents="none" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
        <Svg width="100%" height="100%" viewBox="0 0 360 511" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="age" cx="50%" cy="50%" r="70%">
              <Stop offset="0" stopColor="#8A5A26" stopOpacity="0" />
              <Stop offset="0.6" stopColor="#8A5A26" stopOpacity="0.08" />
              <Stop offset="0.9" stopColor="#5A3212" stopOpacity="0.38" />
              <Stop offset="1" stopColor="#3A1E08" stopOpacity="0.6" />
            </RadialGradient>
            <RadialGradient id="corner" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#2A1405" stopOpacity="0.55" />
              <Stop offset="1" stopColor="#2A1405" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="spill" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#8A5A26" stopOpacity="0" />
              <Stop offset="0.82" stopColor="#8A5A26" stopOpacity="0.06" />
              <Stop offset="1" stopColor="#6B3F15" stopOpacity="0.22" />
            </RadialGradient>
          </Defs>
          {/* 카드 전체에 옅게 깔린 항해선 */}
          <G opacity={0.07}>
            {Array.from({ length: 12 }, (_, index) => {
              const angle = (index * Math.PI) / 6;
              return (
                <Line
                  key={index}
                  x1={300}
                  y1={470}
                  x2={300 + Math.cos(angle) * 700}
                  y2={470 + Math.sin(angle) * 700}
                  stroke={theme.ink}
                  strokeWidth={0.8}
                />
              );
            })}
          </G>
          {/* 커피·바닷물 얼룩 */}
          <Circle cx={22} cy={300} r={16} fill="url(#spill)" />
          <Circle cx={344} cy={420} r={14} fill="url(#spill)" />
          {/* 그을린 모서리 */}
          <Circle cx={0} cy={0} r={60} fill="url(#corner)" />
          <Circle cx={360} cy={0} r={48} fill="url(#corner)" />
          <Circle cx={0} cy={511} r={52} fill="url(#corner)" />
          <Circle cx={360} cy={511} r={64} fill="url(#corner)" />
          <Rect x={0} y={0} width={360} height={511} fill="url(#age)" />
          {/* 찢긴 듯 들쭉날쭉한 가장자리 그림자 */}
          <Path
            d="M0 0 H360 V511 H0 Z M5 7 L40 4 L80 8 L130 5 L170 9 L220 4 L268 8 L310 5 L355 8 L352 60 L356 120 L351 190 L355 260 L352 330 L356 400 L352 460 L354 505 L300 507 L250 503 L200 507 L150 504 L100 508 L50 504 L6 506 L8 450 L4 390 L8 320 L4 250 L7 180 L4 110 L7 50 Z"
            fill="#3A1E08"
            fillRule="evenodd"
            opacity={0.28}
          />
        </Svg>
      </View>
    );
  }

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
