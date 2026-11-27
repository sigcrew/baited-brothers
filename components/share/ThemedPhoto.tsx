import type { ReactNode } from "react";
import { Image, Text, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";

import { TreasureMapArt } from "@/components/share/TreasureMapArt";
import { DECORATION_DOTS, TREASURE_MARK, TREASURE_ROUTE, type CardThemeStyle } from "@/src/theme/cardThemes";
import { monoFont } from "@/src/theme/fieldJournal";

/**
 * 테마의 사진 칸. 사진·덮개·별/눈 장식을 깔고 그 위에 children을 올린다.
 * 사진이 없는 테마(어탁)는 대표 어종 그림을 먹색으로 찍어 어탁처럼 보여 준다.
 */
export const ThemedPhoto = ({
  theme,
  px,
  inkFish,
  style,
  children,
}: {
  theme: CardThemeStyle;
  px: (value: number) => number;
  /** 어탁 테마에서 찍을 어종 그림 */
  inkFish?: ImageSourcePropType | null;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) => {
  const photoPosition =
    theme.photoAlign === "top"
      ? { top: 0 }
      : theme.photoAlign === "bottom"
        ? { bottom: 0 }
        : { top: "-20%" as const };
  return (
    <View
      style={[
        { overflow: "hidden", borderWidth: px(1), borderColor: theme.ink, backgroundColor: theme.photoBackdrop },
        style,
      ]}
    >
      {theme.photo ? (
        <Image
          source={theme.photo}
          resizeMode="cover"
          style={{ position: "absolute", left: 0, right: 0, width: "100%", height: "140%", ...photoPosition }}
        />
      ) : theme.art === "treasureMap" ? (
        <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}>
          <TreasureMapArt ink={theme.ink} red={theme.accent} paper={theme.photoBackdrop} />
        </View>
      ) : inkFish ? (
        // 연도·제목이 왼쪽 위에 앉으니 어탁은 오른쪽 아래에 찍는다(최대어 도장 자리는 비워 둔다).
        <Image
          source={inkFish}
          resizeMode="contain"
          style={{
            position: "absolute",
            right: "16%",
            bottom: "6%",
            width: "58%",
            height: "42%",
            tintColor: theme.ink,
            opacity: 0.86,
            transform: [{ rotate: "-6deg" }],
          }}
        />
      ) : null}
      <View style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.photoOverlay }} />
      {theme.decoration === "treasure" ? (
        <>
          {TREASURE_ROUTE.map((dot, index) => (
            <View
              key={index}
              style={{
                position: "absolute",
                left: `${dot.x * 100}%`,
                top: `${dot.y * 100}%`,
                width: px(5),
                height: px(2),
                backgroundColor: theme.accent,
                opacity: 0.9,
                transform: [{ rotate: `${-28 + index * 4}deg` }],
              }}
            />
          ))}
          {/* 보물 자리 X와 나침반 방위 */}
          <Text
            style={{
              position: "absolute",
              left: `${TREASURE_MARK.x * 100}%`,
              top: `${TREASURE_MARK.y * 100}%`,
              marginLeft: -px(11),
              marginTop: -px(16),
              color: theme.accent,
              fontFamily: monoFont,
              fontSize: px(30),
              lineHeight: px(34),
              fontWeight: "700",
              textShadowColor: "rgba(243,226,184,0.7)",
              textShadowRadius: px(4),
            }}
          >
            X
          </Text>
          {/* 나침반: 동그라미, 십자선, 북쪽 바늘(붉은 마름모), 위에 N */}
          <View style={{ position: "absolute", right: px(12), top: px(16), width: px(34), height: px(34), alignItems: "center", justifyContent: "center", opacity: 0.9 }}>
            <View style={{ position: "absolute", width: px(34), height: px(34), borderRadius: px(17), borderWidth: px(1), borderColor: theme.photoText }} />
            <View style={{ position: "absolute", width: px(24), height: px(24), borderRadius: px(12), borderWidth: px(0.5), borderColor: theme.photoText, opacity: 0.6 }} />
            <View style={{ position: "absolute", width: px(1), height: px(40), backgroundColor: theme.photoText, opacity: 0.55 }} />
            <View style={{ position: "absolute", width: px(40), height: px(1), backgroundColor: theme.photoText, opacity: 0.55 }} />
            <View style={{ position: "absolute", top: px(6), width: px(7), height: px(7), backgroundColor: theme.accent, transform: [{ scaleY: 1.7 }, { rotate: "45deg" }] }} />
            <View style={{ position: "absolute", width: px(4), height: px(4), borderRadius: px(2), backgroundColor: theme.photoText }} />
            <Text style={{ position: "absolute", top: -px(13), color: theme.photoText, fontFamily: monoFont, fontSize: px(8), lineHeight: px(10) }}>N</Text>
          </View>
        </>
      ) : null}
      {theme.decoration === "stars" || theme.decoration === "snow"
        ? DECORATION_DOTS.map((dot, index) => (
            <View
              key={index}
              style={{
                position: "absolute",
                left: `${dot.x * 100}%`,
                top: `${dot.y * 100}%`,
                width: px(dot.r * (theme.decoration === "snow" ? 2.6 : 2)),
                height: px(dot.r * (theme.decoration === "snow" ? 2.6 : 2)),
                borderRadius: px(dot.r * 2),
                backgroundColor: theme.decoration === "snow" ? "rgba(255,255,255,0.9)" : "rgba(255,236,190,0.85)",
              }}
            />
          ))
        : null}
      {children}
    </View>
  );
};

/** 사진 위에 얹는 글자의 그림자. 밝은 하늘에서도 읽히게 한다. */
export const photoTextShadow = (theme: CardThemeStyle, px: (value: number) => number) =>
  theme.photoTextGlow === "dark"
    ? { textShadowColor: "rgba(0,0,0,0.45)", textShadowOffset: { width: 0, height: px(1) }, textShadowRadius: px(8) }
    : theme.photoTextGlow === "light"
      ? { textShadowColor: theme.photoBackdrop, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: px(10) }
      : {};

/**
 * 양피지 가장자리를 그을린 듯 어둡게. 바깥 테두리와 여백(약 9pt) 안에서만 얇은 띠를 겹쳐
 * 바깥으로 갈수록 짙어지게 하고, 내용 영역에는 닿지 않는다.
 */
export const EdgeBurn = ({ color, px }: { color: string; px: (value: number) => number }) => (
  <>
    {[
      { inset: 0, width: 5 },
      { inset: 0, width: 3 },
      { inset: 0, width: 8 },
    ].map((band, index) => (
      <View
        key={index}
        pointerEvents="none"
        style={{
          position: "absolute",
          top: px(band.inset),
          right: px(band.inset),
          bottom: px(band.inset),
          left: px(band.inset),
          borderWidth: px(band.width),
          borderColor: color,
        }}
      />
    ))}
  </>
);
