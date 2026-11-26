import { Image, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { SHARE_JOIN_URL } from "@/src/lib/shareCard";
import { yearHeroFigures, type YearStats } from "@/src/lib/yearStats";
import {
  FIELD_COLORS,
  antonNumberStyle,
  bodyExtraBoldFont,
  bodyFont,
  displayFont,
  monoFont,
} from "@/src/theme/fieldJournal";

// 조과 공유 카드와 같은 공용 팔레트를 써서 두 카드가 한 시리즈로 보이게 한다.
const COLORS = {
  paper: FIELD_COLORS.cream,
  ink: FIELD_COLORS.ink,
  teal: FIELD_COLORS.teal,
  orange: FIELD_COLORS.orange,
  photo: FIELD_COLORS.photo,
  qr: FIELD_COLORS.creamLight,
};

const BRAND_ICON = require("@/assets/images/card-app-icon-transparent.png");
const PAPER_TEXTURE = require("@/assets/images/design/catch-card-paper-texture.png");
const SEA_PHOTO = require("@/assets/images/design/first-trip-cover-v1.png");

const formatSize = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

/** 최대어 도장: 조과 카드의 둥근 주황 도장과 같은 모양. */
const BestStamp = ({
  best,
  px,
}: {
  best: NonNullable<YearStats["biggest"]>;
  px: (value: number) => number;
}) => (
  <View
    style={{
      width: px(82),
      height: px(82),
      borderRadius: px(41),
      borderWidth: px(2),
      borderColor: COLORS.orange,
      backgroundColor: COLORS.paper,
      alignItems: "center",
      justifyContent: "center",
      transform: [{ rotate: "-10deg" }],
    }}
  >
    <View
      style={{
        position: "absolute",
        inset: px(4),
        borderRadius: px(37),
        borderWidth: px(1),
        borderColor: COLORS.orange,
        borderStyle: "dashed",
      }}
    />
    <Text
      style={{
        color: COLORS.orange,
        fontFamily: monoFont,
        fontSize: px(6.5),
        letterSpacing: px(1),
      }}
    >
      BEST
    </Text>
    <Text
      style={{
        marginTop: -px(3),
        color: COLORS.orange,
        ...antonNumberStyle(px(21)),
      }}
    >
      {formatSize(best.sizeCm)}cm
    </Text>
    <Text
      numberOfLines={1}
      style={{
        maxWidth: px(60),
        marginTop: -px(3),
        color: COLORS.orange,
        fontFamily: bodyExtraBoldFont,
        fontSize: px(9),
        lineHeight: px(12),
      }}
    >
      {best.name}
    </Text>
  </View>
);

/** 열두 달을 자 눈금처럼: 잡은 달은 눈금이 길고, 가장 많이 잡은 달은 주황. */
const MonthRuler = ({
  stats,
  px,
}: {
  stats: YearStats;
  px: (value: number) => number;
}) => {
  const max = Math.max(1, ...stats.monthlyCatches);
  return (
    <View>
      <View
        style={{ flexDirection: "row", alignItems: "flex-end", height: px(24) }}
      >
        {stats.monthlyCatches.map((count, index) => (
          <View key={index} style={{ flex: 1, alignItems: "center" }}>
            <View
              style={{
                width: count > 0 ? px(6) : px(1),
                height:
                  count > 0
                    ? px(8 + (count / max) * 16)
                    : px(index % 3 === 2 ? 9 : 5),
                backgroundColor:
                  index + 1 === stats.busiestMonth ? COLORS.orange : COLORS.ink,
              }}
            />
          </View>
        ))}
      </View>
      <View style={{ height: px(1), backgroundColor: COLORS.ink }} />
      <View style={{ flexDirection: "row", marginTop: px(3) }}>
        {stats.monthlyCatches.map((_, index) => (
          <Text
            key={index}
            style={{
              flex: 1,
              textAlign: "center",
              color:
                index + 1 === stats.busiestMonth ? COLORS.orange : COLORS.ink,
              fontFamily: monoFont,
              fontSize: px(7.5),
              lineHeight: px(10),
            }}
          >
            {index + 1}
          </Text>
        ))}
      </View>
    </View>
  );
};

/**
 * "한 해 낚시" 공유 카드. 조과 카드와 같은 종이 표본 카드 틀에
 * 사진 칸 대신 홈의 새벽 바다 사진을 넣고 그 위에 연도를 크게 올린다.
 */
export const YearStatsShareCard = ({
  stats,
  width,
}: {
  stats: YearStats;
  width: number;
}) => {
  const scale = width / 360;
  const px = (value: number) => value * scale;
  const figures = yearHeroFigures(stats);
  // 하늘이 밝은 사진이라 글자 뒤에 옅은 그림자를 깔아 읽히게 한다.
  const photoText = {
    textShadowColor: "rgba(11,39,48,0.55)",
    textShadowOffset: { width: 0, height: px(1) },
    textShadowRadius: px(8),
  };

  return (
    <View
      collapsable={false}
      style={{
        width,
        height: width * 1.42,
        overflow: "hidden",
        backgroundColor: COLORS.paper,
      }}
    >
      <Image
        source={PAPER_TEXTURE}
        resizeMode="repeat"
        style={{
          position: "absolute",
          inset: 0,
          width: "112%",
          height: "112%",
          opacity: 0.24,
        }}
      />

      <View
        style={{
          flex: 1,
          borderWidth: px(3),
          borderColor: COLORS.ink,
          padding: px(5),
        }}
      >
        <View
          style={{
            flex: 1,
            borderWidth: px(1),
            borderColor: COLORS.teal,
            paddingHorizontal: px(12),
            paddingTop: px(7),
            paddingBottom: px(8),
          }}
        >
          {/* 머리: 조과 카드와 같은 줄 */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              minHeight: px(29),
            }}
          >
            <Image
              source={BRAND_ICON}
              style={{ width: px(28), height: px(28) }}
            />
            <Text
              style={{
                marginLeft: px(7),
                color: COLORS.ink,
                fontFamily: bodyExtraBoldFont,
                fontSize: px(16),
                lineHeight: px(20),
              }}
            >
              낚시당한 녀석들
            </Text>
            <Text
              style={{
                marginLeft: "auto",
                color: COLORS.ink,
                fontFamily: monoFont,
                fontSize: px(9),
                lineHeight: px(11),
                letterSpacing: px(1.2),
              }}
            >
              YEAR-{stats.year}
            </Text>
          </View>
          <View
            style={{
              height: px(1),
              marginTop: px(4),
              backgroundColor: COLORS.teal,
            }}
          />

          {/* 바다 사진 창: 사진 위에 연도를 크게 올린다. */}
          <View style={{ flex: 1, marginTop: px(9) }}>
            <View
              style={{
                flex: 1,
                overflow: "hidden",
                borderWidth: px(1),
                borderColor: COLORS.ink,
                backgroundColor: COLORS.photo,
              }}
            >
              <Image
                source={SEA_PHOTO}
                resizeMode="cover"
                style={{ position: "absolute", width: "100%", height: "100%" }}
              />
              <View
                style={{
                  position: "absolute",
                  inset: 0,
                  backgroundColor: "rgba(11,39,48,0.22)",
                }}
              />
              <View style={{ padding: px(12) }}>
                <Text
                  style={{
                    ...photoText,
                    color: COLORS.paper,
                    fontFamily: monoFont,
                    fontSize: px(10),
                    letterSpacing: px(2),
                  }}
                >
                  FISHING YEAR IN REVIEW
                </Text>
                <Text
                  style={{
                    ...photoText,
                    marginTop: -px(2),
                    color: COLORS.paper,
                    ...antonNumberStyle(px(78)),
                  }}
                >
                  {stats.year}
                </Text>
                <Text
                  style={{
                    ...photoText,
                    marginTop: -px(10),
                    color: COLORS.paper,
                    fontFamily: displayFont,
                    fontSize: px(22),
                    lineHeight: px(28),
                  }}
                >
                  나의 낚시 일지
                </Text>
              </View>
            </View>
            {stats.biggest ? (
              <View
                style={{ position: "absolute", right: -px(4), bottom: -px(14) }}
              >
                <BestStamp best={stats.biggest} px={px} />
              </View>
            ) : null}
          </View>

          {/* 열두 달 눈금 */}
          <View style={{ marginTop: px(16) }}>
            <MonthRuler stats={stats} px={px} />
          </View>

          {/* 많이 잡은 어종: 숫자만으로는 무엇을 잡았는지 안 보여서 세 종까지 이름을 적는다. */}
          {stats.topSpecies.length > 0 ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginTop: px(8),
              }}
            >
              <Text
                style={{
                  color: COLORS.teal,
                  fontFamily: monoFont,
                  fontSize: px(8),
                  letterSpacing: px(1.2),
                }}
              >
                TOP CATCH
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  marginLeft: px(8),
                  color: COLORS.ink,
                  fontFamily: bodyExtraBoldFont,
                  fontSize: px(12),
                  lineHeight: px(16),
                }}
              >
                {stats.topSpecies
                  .slice(0, 3)
                  .map((item) => `${item.name} ${item.count}`)
                  .join("  ·  ")}
              </Text>
            </View>
          ) : null}

          {/* 숫자 세 개 */}
          <View
            style={{
              height: px(1),
              marginTop: px(8),
              backgroundColor: COLORS.teal,
            }}
          />
          <View style={{ flexDirection: "row", paddingVertical: px(4) }}>
            {figures.map((figure, index) => (
              <View
                key={figure.label}
                style={{
                  flex: 1,
                  alignItems: "center",
                  borderLeftWidth: index === 0 ? 0 : px(1),
                  borderColor: COLORS.teal,
                }}
              >
                <Text
                  style={{
                    color: figure.accent ? COLORS.orange : COLORS.ink,
                    ...antonNumberStyle(px(28)),
                  }}
                >
                  {figure.value}
                </Text>
                <Text
                  style={{
                    marginTop: -px(4),
                    color: COLORS.ink,
                    fontFamily: bodyExtraBoldFont,
                    fontSize: px(10),
                    lineHeight: px(13),
                  }}
                >
                  {figure.label}
                </Text>
              </View>
            ))}
          </View>
          <View style={{ height: px(1), backgroundColor: COLORS.teal }} />

          {/* 바닥 */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              marginTop: px(7),
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: COLORS.ink,
                  fontFamily: bodyExtraBoldFont,
                  fontSize: px(13),
                  lineHeight: px(17),
                }}
              >
                출조부터 도감까지, 나만의 낚시 일지
              </Text>
              <Text
                style={{
                  marginTop: px(1),
                  color: COLORS.teal,
                  fontFamily: bodyFont,
                  fontSize: px(10),
                  lineHeight: px(14),
                }}
              >
                QR을 찍고 내 기록을 시작하세요
              </Text>
            </View>
            <View
              style={{
                padding: px(2),
                borderWidth: px(1),
                borderColor: COLORS.ink,
                backgroundColor: COLORS.qr,
              }}
            >
              <QRCode
                value={SHARE_JOIN_URL}
                size={px(38)}
                color={COLORS.ink}
                backgroundColor={COLORS.qr}
                ecl="M"
              />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};
