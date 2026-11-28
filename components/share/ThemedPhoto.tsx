import type { ReactNode } from "react";
import { Image, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";

import type { ShareCardImageEvents } from "@/components/share/useShareCardImages";
import { DECORATION_DOTS, type CardThemeStyle } from "@/src/theme/cardThemes";

/**
 * 테마의 사진 칸. 사진·덮개·별/눈 장식을 깔고 그 위에 children을 올린다.
 * 사진이 없는 테마(어탁)는 대표 어종 그림을 먹색으로 찍어 어탁처럼 보여 준다.
 */
export const ThemedPhoto = ({
  theme,
  px,
  inkFish,
  imageEvents,
  style,
  children,
}: {
  theme: CardThemeStyle;
  px: (value: number) => number;
  /** 어탁 테마에서 찍을 어종 그림 */
  inkFish?: ImageSourcePropType | null;
  imageEvents?: ShareCardImageEvents;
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
          {...imageEvents?.("photo")}
          source={theme.photo}
          resizeMode="cover"
          style={theme.photoAlign === "frame"
            ? { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }
            : { position: "absolute", left: 0, right: 0, width: "100%", height: "140%", ...photoPosition }}
        />
      ) : inkFish ? (
        // 연도·제목이 왼쪽 위에 앉으니 어탁은 오른쪽 아래에 찍는다(최대어 도장 자리는 비워 둔다).
        <Image
          {...imageEvents?.("photo")}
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
