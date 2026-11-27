import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { monoFont } from "@/src/theme/fieldJournal";

/**
 * 해적 테마의 사진 칸: 동판화 느낌의 옛 보물지도.
 * - 해안선은 고정된 사인 노이즈로 만든 자연스러운 곡선이고, 바깥에 옛 지도식 물결선을 겹쳐 그린다.
 * - 왼쪽 위(연도·제목 자리)는 바다로 비워 두고, 섬과 보물(X)은 오른쪽·아래에 둔다.
 * - 오른쪽 아래 모서리는 최대어 도장이 덮으므로 중요한 그림을 두지 않는다.
 * 좌표는 300×220 기준이다.
 */

type Island = { cx: number; cy: number; r: number; seed: number; squash?: number };

// 같은 모양이 늘 나오도록 고정 노이즈로 해안선을 만든다.
const coastPoints = ({ cx, cy, r, seed, squash = 0.72 }: Island, grow = 0) => {
  const points: Array<[number, number]> = [];
  const steps = 72;
  for (let i = 0; i < steps; i += 1) {
    const t = (i / steps) * Math.PI * 2;
    const wobble =
      0.16 * Math.sin(2 * t + seed) +
      0.1 * Math.sin(3 * t + seed * 1.7) +
      0.06 * Math.sin(7 * t + seed * 2.3) +
      0.035 * Math.sin(13 * t + seed * 0.9) +
      0.02 * Math.sin(23 * t + seed * 3.1);
    const radius = r * (1 + wobble) + grow;
    points.push([cx + Math.cos(t) * radius, cy + Math.sin(t) * radius * squash]);
  }
  return points;
};

const smoothPath = (points: Array<[number, number]>) => {
  // 이웃 점의 중간을 지나는 2차 곡선으로 매끄럽게 잇는다.
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = "";
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    const [mx, my] = mid(point, next);
    if (index === 0) {
      const [sx, sy] = mid(points[points.length - 1], point);
      d += `M${sx.toFixed(1)} ${sy.toFixed(1)} `;
    }
    d += `Q${point[0].toFixed(1)} ${point[1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)} `;
  });
  return `${d}Z`;
};

const BIG: Island = { cx: 204, cy: 140, r: 46, seed: 1.3, squash: 0.66 };
const ISLETS: Island[] = [
  { cx: 120, cy: 182, r: 15, seed: 4.2, squash: 0.62 },
  { cx: 276, cy: 116, r: 10, seed: 2.7, squash: 0.8 },
  { cx: 150, cy: 118, r: 7, seed: 5.5, squash: 0.75 },
];

const Mountain = ({ x, y, s, ink }: { x: number; y: number; s: number; ink: string }) => (
  <G>
    {/* 햇빛 반대편(오른쪽)에 음영 */}
    <Path d={`M${x} ${y} L${x + 5 * s} ${y - 9 * s} L${x + 5 * s} ${y} Z`} fill={ink} opacity={0.08} />
    <Path d={`M${x + 5 * s} ${y - 9 * s} L${x + 10 * s} ${y} L${x + 5 * s} ${y} Z`} fill={ink} opacity={0.32} />
    <Path d={`M${x} ${y} L${x + 5 * s} ${y - 9 * s} L${x + 10 * s} ${y}`} stroke={ink} strokeWidth={0.9} fill="none" strokeLinejoin="round" />
    <Path d={`M${x + 5 * s} ${y - 9 * s} L${x + 6.5 * s} ${y - 5 * s} L${x + 5.8 * s} ${y - 2 * s}`} stroke={ink} strokeWidth={0.5} fill="none" />
  </G>
);

const Tree = ({ x, y, ink }: { x: number; y: number; ink: string }) => (
  <G>
    <Line x1={x} y1={y} x2={x} y2={y + 3.2} stroke={ink} strokeWidth={0.7} />
    <Circle cx={x} cy={y - 1} r={2.2} fill="#B99A5E" stroke={ink} strokeWidth={0.6} />
    <Path d={`M${x + 0.6} ${y - 2.5} q1.2 1 0.9 2.6`} stroke={ink} strokeWidth={0.5} fill="none" />
  </G>
);

const Wave = ({ x, y, ink, w = 9 }: { x: number; y: number; ink: string; w?: number }) => (
  <Path d={`M${x} ${y} q${w / 4} -2.6 ${w / 2} 0 q${w / 4} 2.6 ${w / 2} 0`} stroke={ink} strokeWidth={0.7} fill="none" strokeLinecap="round" />
);

export const TreasureMapArt = ({ ink, red, paper }: { ink: string; red: string; paper: string }) => {
  const compass = { x: 254, y: 46, r: 26 };
  const bigCoast = smoothPath(coastPoints(BIG));
  const land = "#D7B979";

  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 220" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <RadialGradient id="tmAge" cx="50%" cy="46%" r="75%">
          <Stop offset="0" stopColor="#FFF4D6" stopOpacity="0.35" />
          <Stop offset="0.55" stopColor={paper} stopOpacity="0" />
          <Stop offset="0.85" stopColor="#7A4A1C" stopOpacity="0.22" />
          <Stop offset="1" stopColor="#3E200A" stopOpacity="0.5" />
        </RadialGradient>
        <RadialGradient id="tmStain" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#8A5A26" stopOpacity="0.02" />
          <Stop offset="0.75" stopColor="#8A5A26" stopOpacity="0.07" />
          <Stop offset="0.92" stopColor="#6B3F15" stopOpacity="0.2" />
          <Stop offset="1" stopColor="#6B3F15" stopOpacity="0" />
        </RadialGradient>
        <ClipPath id="tmBigIsland">
          <Path d={bigCoast} />
        </ClipPath>
      </Defs>

      <Rect x={0} y={0} width={300} height={220} fill={paper} />

      {/* 항해선: 나침반과 왼쪽 아래 작은 기준점에서 퍼진다 */}
      <G opacity={0.16}>
        {Array.from({ length: 32 }, (_, index) => {
          const angle = (index * Math.PI) / 16;
          return (
            <Line
              key={`a${index}`}
              x1={compass.x}
              y1={compass.y}
              x2={compass.x + Math.cos(angle) * 460}
              y2={compass.y + Math.sin(angle) * 460}
              stroke={index % 4 === 0 ? red : ink}
              strokeWidth={index % 2 === 0 ? 0.5 : 0.25}
            />
          );
        })}
        {Array.from({ length: 16 }, (_, index) => {
          const angle = (index * Math.PI) / 8;
          return (
            <Line
              key={`b${index}`}
              x1={36}
              y1={168}
              x2={36 + Math.cos(angle) * 460}
              y2={168 + Math.sin(angle) * 460}
              stroke={ink}
              strokeWidth={0.25}
            />
          );
        })}
      </G>

      {/* 위도·경도 테두리 눈금 */}
      <G stroke={ink} strokeWidth={0.6} opacity={0.7}>
        <Rect x={3} y={3} width={294} height={214} fill="none" />
        <Rect x={6} y={6} width={288} height={208} fill="none" strokeWidth={0.3} />
        {Array.from({ length: 29 }, (_, index) => (
          <Line key={`t${index}`} x1={6 + index * 10} y1={3} x2={6 + index * 10} y2={index % 3 === 0 ? 6 : 4.6} />
        ))}
        {Array.from({ length: 29 }, (_, index) => (
          <Line key={`bt${index}`} x1={6 + index * 10} y1={217} x2={6 + index * 10} y2={index % 3 === 0 ? 214 : 215.4} />
        ))}
      </G>

      {/* 섬 둘레의 옛 지도식 물결선(바깥으로 갈수록 옅게) */}
      {[BIG, ...ISLETS].map((island, islandIndex) =>
        [3, 6.5, 10.5, 15].map((grow, ringIndex) => (
          <Path
            key={`r${islandIndex}-${ringIndex}`}
            d={smoothPath(coastPoints(island, grow * (island === BIG ? 1 : 0.6)))}
            fill="none"
            stroke={ink}
            strokeWidth={0.45}
            opacity={0.5 - ringIndex * 0.11}
          />
        )),
      )}

      {/* 큰 섬 */}
      <Path d={bigCoast} fill={land} />
      <G clipPath="url(#tmBigIsland)">
        {/* 남동쪽 해안 음영 해칭 */}
        {Array.from({ length: 26 }, (_, index) => (
          <Line
            key={`h${index}`}
            x1={150 + index * 5}
            y1={200}
            x2={190 + index * 5}
            y2={120}
            stroke={ink}
            strokeWidth={0.35}
            opacity={0.35}
          />
        ))}
        <Path d={smoothPath(coastPoints({ ...BIG, cx: BIG.cx - 6, cy: BIG.cy - 5 }, -4))} fill={land} />
        {/* 안쪽 등고선 */}
        <Path d={smoothPath(coastPoints(BIG, -11))} fill="none" stroke={ink} strokeWidth={0.4} strokeDasharray="1.6 1.8" opacity={0.6} />
        <Path d={smoothPath(coastPoints({ ...BIG, cx: BIG.cx - 4, cy: BIG.cy - 4 }, -22))} fill="none" stroke={ink} strokeWidth={0.35} opacity={0.4} />
      </G>
      <Path d={bigCoast} fill="none" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />

      {/* 산맥과 숲 */}
      <Mountain x={176} y={132} s={1.1} ink={ink} />
      <Mountain x={186} y={128} s={1.45} ink={ink} />
      <Mountain x={200} y={131} s={1.05} ink={ink} />
      <Mountain x={170} y={142} s={0.8} ink={ink} />
      {[
        [222, 128], [228, 132], [233, 127], [226, 137], [236, 134], [240, 141], [218, 156], [224, 160], [189, 158], [195, 162],
      ].map(([x, y]) => (
        <Tree key={`${x}-${y}`} x={x} y={y} ink={ink} />
      ))}

      {/* 작은 섬들 */}
      {ISLETS.map((island, index) => (
        <G key={`i${index}`}>
          <Path d={smoothPath(coastPoints(island))} fill={land} stroke={ink} strokeWidth={1.1} />
          <Path d={smoothPath(coastPoints(island, -3.5))} fill="none" stroke={ink} strokeWidth={0.35} strokeDasharray="1.2 1.4" opacity={0.6} />
        </G>
      ))}
      <Mountain x={115} y={182} s={0.7} ink={ink} />

      {/* 물결 */}
      <G opacity={0.55}>
        {[
          [28, 150], [54, 128], [84, 160], [70, 200], [40, 196], [104, 140], [146, 160], [160, 206], [256, 190], [272, 160], [126, 90], [92, 112], [224, 92], [190, 80],
        ].map(([x, y]) => (
          <Wave key={`w${x}-${y}`} x={x} y={y} ink={ink} />
        ))}
      </G>

      {/* 보물로 가는 항로: 배에서 출발해 섬 해안에 닿고, 육지에서는 발자국 점선 */}
      <Path
        d="M44 186 C70 176 90 170 104 158 C118 146 134 150 150 146 C160 144 166 146 172 150"
        fill="none"
        stroke={red}
        strokeWidth={1.6}
        strokeDasharray="4.5 3.5"
        strokeLinecap="round"
      />
      <Path
        d="M172 150 C180 154 188 154 194 150 C198 147 200 146 203 146"
        fill="none"
        stroke={red}
        strokeWidth={1.4}
        strokeDasharray="1 3"
        strokeLinecap="round"
      />

      {/* 붓으로 그은 X: 끝이 가는 두 획 */}
      <G>
        <Polygon points="196,137 199,135 214,153 211,155.5" fill={red} />
        <Polygon points="212,136 215,138.5 199.5,155 197,152.5" fill={red} />
        <Circle cx={205.5} cy={145.5} r={14} fill="none" stroke={red} strokeWidth={0.6} strokeDasharray="1.6 1.8" opacity={0.85} />
      </G>
      <SvgText x={205} y={176} fill={ink} fontSize={7.5} fontFamily={monoFont} letterSpacing={1.6} textAnchor="middle">
        TREASURE
      </SvgText>

      {/* 돛단배(갤리온) */}
      <G>
        <Path d="M30 192 L58 192 L53 199 L35 199 Z" fill="#8C6236" stroke={ink} strokeWidth={0.8} strokeLinejoin="round" />
        <Line x1={38} y1={192} x2={38} y2={174} stroke={ink} strokeWidth={0.8} />
        <Line x1={48} y1={192} x2={48} y2={170} stroke={ink} strokeWidth={0.8} />
        <Path d="M38 176 q6 4 0 12 z" fill="#F1E2BC" stroke={ink} strokeWidth={0.6} />
        <Path d="M48 172 q8 5 0 15 z" fill="#F1E2BC" stroke={ink} strokeWidth={0.6} />
        <Path d="M48 170 l6 2 l-6 2 z" fill={red} />
        <Path d="M27 201 q4 -2 8 0 q4 2 8 0 q4 -2 8 0 q4 2 8 0" stroke={ink} strokeWidth={0.6} fill="none" opacity={0.7} />
      </G>

      {/* 나침반 장미: 눈금 테, 16방위 바늘, 북쪽은 붉은 바늘 */}
      <G>
        <Circle cx={compass.x} cy={compass.y} r={compass.r} fill="#F2E3BD" stroke={ink} strokeWidth={0.9} />
        <Circle cx={compass.x} cy={compass.y} r={compass.r - 3.5} fill="none" stroke={ink} strokeWidth={0.4} />
        {Array.from({ length: 64 }, (_, index) => {
          const angle = (index * Math.PI) / 32;
          const inner = compass.r - (index % 4 === 0 ? 3.5 : 2);
          return (
            <Line
              key={`c${index}`}
              x1={compass.x + Math.cos(angle) * inner}
              y1={compass.y + Math.sin(angle) * inner}
              x2={compass.x + Math.cos(angle) * compass.r}
              y2={compass.y + Math.sin(angle) * compass.r}
              stroke={ink}
              strokeWidth={0.35}
            />
          );
        })}
        {/* 사이 방위(옅은 짧은 바늘) */}
        {Array.from({ length: 8 }, (_, index) => {
          const angle = (index * Math.PI) / 4 + Math.PI / 8;
          const tip = compass.r - 9;
          const side = 2.2;
          const tx = compass.x + Math.cos(angle) * tip;
          const ty = compass.y + Math.sin(angle) * tip;
          const lx = compass.x + Math.cos(angle + Math.PI / 2) * side;
          const ly = compass.y + Math.sin(angle + Math.PI / 2) * side;
          const rx = compass.x + Math.cos(angle - Math.PI / 2) * side;
          const ry = compass.y + Math.sin(angle - Math.PI / 2) * side;
          return <Polygon key={`m${index}`} points={`${tx},${ty} ${lx},${ly} ${rx},${ry}`} fill="#C9AE74" stroke={ink} strokeWidth={0.3} />;
        })}
        {/* 대각 방위 */}
        {Array.from({ length: 4 }, (_, index) => {
          const angle = (index * Math.PI) / 2 + Math.PI / 4;
          const tip = compass.r - 6;
          const side = 3;
          const tx = compass.x + Math.cos(angle) * tip;
          const ty = compass.y + Math.sin(angle) * tip;
          const lx = compass.x + Math.cos(angle + Math.PI / 2) * side;
          const ly = compass.y + Math.sin(angle + Math.PI / 2) * side;
          const rx = compass.x + Math.cos(angle - Math.PI / 2) * side;
          const ry = compass.y + Math.sin(angle - Math.PI / 2) * side;
          return (
            <G key={`d${index}`}>
              <Polygon points={`${tx},${ty} ${lx},${ly} ${compass.x},${compass.y}`} fill={ink} />
              <Polygon points={`${tx},${ty} ${rx},${ry} ${compass.x},${compass.y}`} fill="#F2E3BD" stroke={ink} strokeWidth={0.3} />
            </G>
          );
        })}
        {/* 동서남북: 한쪽은 칠하고 한쪽은 비워 입체감 */}
        {Array.from({ length: 4 }, (_, index) => {
          const angle = (index * Math.PI) / 2 - Math.PI / 2;
          const tip = compass.r - 1;
          const side = 4;
          const tx = compass.x + Math.cos(angle) * tip;
          const ty = compass.y + Math.sin(angle) * tip;
          const lx = compass.x + Math.cos(angle + Math.PI / 2) * side;
          const ly = compass.y + Math.sin(angle + Math.PI / 2) * side;
          const rx = compass.x + Math.cos(angle - Math.PI / 2) * side;
          const ry = compass.y + Math.sin(angle - Math.PI / 2) * side;
          const north = index === 0;
          return (
            <G key={`n${index}`}>
              <Polygon points={`${tx},${ty} ${lx},${ly} ${compass.x},${compass.y}`} fill={north ? red : ink} />
              <Polygon points={`${tx},${ty} ${rx},${ry} ${compass.x},${compass.y}`} fill={north ? "#E8B8A8" : "#F2E3BD"} stroke={north ? red : ink} strokeWidth={0.35} />
            </G>
          );
        })}
        <Circle cx={compass.x} cy={compass.y} r={2.6} fill="#F2E3BD" stroke={ink} strokeWidth={0.6} />
        <Circle cx={compass.x} cy={compass.y} r={0.9} fill={ink} />
        <SvgText x={compass.x} y={compass.y - compass.r - 3} fill={red} fontSize={8} fontWeight="bold" fontFamily={monoFont} textAnchor="middle">
          N
        </SvgText>
      </G>

      {/* 거리 눈금 막대 */}
      <G>
        <Rect x={232} y={86} width={40} height={2.6} fill="none" stroke={ink} strokeWidth={0.5} />
        {[0, 1, 2, 3].map((index) => (
          <Rect key={`s${index}`} x={232 + index * 10} y={86} width={10} height={2.6} fill={index % 2 === 0 ? ink : "none"} />
        ))}
        <SvgText x={252} y={95} fill={ink} fontSize={4.6} fontFamily={monoFont} letterSpacing={0.8} textAnchor="middle">
          LEAGUES
        </SvgText>
      </G>

      {/* 얼룩·바랜 가장자리 */}
      <Circle cx={74} cy={64} r={30} fill="url(#tmStain)" />
      <Circle cx={168} cy={196} r={20} fill="url(#tmStain)" />
      <Rect x={0} y={0} width={300} height={220} fill="url(#tmAge)" />
    </Svg>
  );
};
