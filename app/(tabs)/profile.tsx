import FontAwesome from "@expo/vector-icons/FontAwesome";
import { Image, ScrollView, Text, View, TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/contexts/AuthContext";
import { useUserCatches } from "@/src/hooks/useUserCatches";
import { useBaitWallet } from "@/src/hooks/useBaitWallet";
import { useFriends } from "@/src/hooks/useFriends";
import { useFishingTrips } from "@/src/hooks/useFishingTrips";
import { useUserAvatar } from "@/src/hooks/useUserAvatar";
import { useFieldNotice } from "@/src/contexts/FieldNoticeContext";
import { ArchiveRule } from "@/components/design/ArchiveRule";
import { ArchiveTabHeader } from "@/components/design/ArchiveTabHeader";
import {
  BADGE_CATALOG,
  createBadgeUnlockContext,
  isBadgeUnlocked,
} from "@/src/data/badges";
import { formatMemberSince, pickDisplayName } from "@/src/lib/userProfile";
import { displayBalance } from "@/src/lib/bait";
import { yearReviewWindow } from "@/src/lib/yearStats";
import { FIELD_COLORS, antonNumberStyle, bodyExtraBoldFont, bodyFont, bodySemiBoldFont, monoFont } from "@/src/theme/fieldJournal";

const YEAR_COVER = require("@/assets/images/design/first-trip-cover-v1.png");

const PROFILE_IMAGE = require("@/assets/images/adaptive-icon-baited.png");

const ProfileRow = ({ icon, label, color = FIELD_COLORS.ink, detail, detailUnit, onPress }: { icon: React.ComponentProps<typeof FontAwesome>["name"]; label: string; color?: string; detail?: string; detailUnit?: string; onPress?: () => void }) => (
  <TouchableOpacity onPress={onPress} disabled={!onPress} className="flex-row items-center border-b py-4" style={{ borderColor: FIELD_COLORS.rule }}>
    {/* 아이콘마다 폭이 달라서(지도 핀은 좁고 신분증은 넓다) 같은 칸 가운데에 두고, 글자는 늘 같은 자리에서 시작한다. */}
    <View style={{ width: 30, height: 24, alignItems: "center", justifyContent: "center" }}>
      <FontAwesome name={icon} size={19} color={color} />
    </View>
    <Text lineBreakStrategyIOS="hangul-word" className="ml-3 flex-1 text-[16px] leading-6" style={{ color, fontFamily: bodySemiBoldFont }}>{label}</Text>
    {detail ? (
      <View className="mr-3 flex-row items-baseline">
        <Text style={{ color: FIELD_COLORS.orange, ...antonNumberStyle(17) }}>{detail}</Text>
        {detailUnit ? (
          <Text className="ml-1 text-[12px]" style={{ color: FIELD_COLORS.orange, fontFamily: bodySemiBoldFont }}>{detailUnit}</Text>
        ) : null}
      </View>
    ) : null}
    <FontAwesome name="long-arrow-right" size={19} color={color} />
  </TouchableOpacity>
);

/** 게스트에게 보여 주는 로그인 안내. 가짜 이름·통계 대신 왜 로그인하는지 말한다. */
const GuestLoginCard = ({ onLogin, onSignUp }: { onLogin: () => void; onSignUp: () => void }) => (
  <View className="my-6 border bg-white px-5 py-5" style={{ borderColor: FIELD_COLORS.rule }}>
    <Text className="text-[11px] tracking-[2px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>GUEST · 둘러보는 중</Text>
    <Text className="mt-2 text-xl" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>로그인하면 기록이 한 계정에 모입니다</Text>
    <Text lineBreakStrategyIOS="hangul-word" className="mt-2 text-sm leading-6" style={{ color: FIELD_COLORS.ink, fontFamily: bodyFont }}>
      출조 계획, 현장 조과, 도감과 배지는 계정에 저장됩니다. 지도의 수온·물때도 로그인 후 볼 수 있습니다.
    </Text>
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="로그인"
      onPress={onLogin}
      className="mt-4 flex-row items-center justify-center py-3"
      style={{ backgroundColor: FIELD_COLORS.teal }}
    >
      <FontAwesome name="sign-in" size={16} color="#FFFFFF" />
      <Text className="ml-2 text-[15px] text-white" style={{ fontFamily: bodyExtraBoldFont }}>로그인</Text>
    </TouchableOpacity>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="회원가입" onPress={onSignUp} className="mt-3 items-center">
      <Text className="text-[13px]" style={{ color: FIELD_COLORS.teal, fontFamily: bodySemiBoldFont }}>아직 계정이 없다면 회원가입</Text>
    </TouchableOpacity>
  </View>
);

const ProfileScreen = () => {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { wallet: baitWallet, isUnavailable: baitUnavailable } = useBaitWallet();
  const { overview: friends, isUnavailable: friendsUnavailable } = useFriends();
  const { session, signOut } = useAuth();
  const { catches, unlockedFishIds } = useUserCatches();
  // 한 해 돌아보기는 홈과 같이 연말(12월~다음 해 1월 15일)에만 보인다. 1월에는 지난해를 가리킨다.
  const yearReview = yearReviewWindow();
  const { trips } = useFishingTrips();
  const avatarUrl = useUserAvatar();
  const { confirm } = useFieldNotice();

  const email = session?.user?.email;
  const displayName = pickDisplayName(
    session?.user?.user_metadata?.display_name,
    session?.user?.user_metadata?.full_name,
  );
  const handleSignOut = async () => {
    const confirmed = await confirm({
      eyebrow: "ACCOUNT · SIGN OUT",
      title: "로그아웃할까요?",
      message: "현재 계정의 기록 동기화를 종료하고 로그인 화면으로 이동합니다.",
      confirmLabel: "로그아웃",
      cancelLabel: "취소",
      destructive: true,
    });
    if (!confirmed) return;
    await signOut();
    router.replace("/(auth)/login");
  };

  const handleGoLogin = () => {
    router.push("/(auth)/login");
  };

  const badgeContext = createBadgeUnlockContext(catches, trips);
  const acquiredBadgeCount = BADGE_CATALOG.filter((badge) =>
    isBadgeUnlocked(badge.id, badgeContext)
  ).length;
  const name = displayName ?? pickDisplayName(email?.split("@")[0]) ?? "바다형제";
  const memberSince = formatMemberSince(session?.user?.created_at);
  const profileStats = [
    { label: "수집 어종", value: unlockedFishIds.size, segment: "encyclopedia" },
    { label: "획득 배지", value: acquiredBadgeCount, segment: "badges" },
    { label: "조과 카드", value: catches.length, segment: "cards" },
  ] as const;

  // 다른 탭처럼 상태바 높이는 바깥 View가 차지한다. ScrollView에 직접 주면 스크롤한 내용이 시계 뒤로 비친다.
  return <View className="flex-1" style={{ paddingTop: insets.top, backgroundColor: FIELD_COLORS.foam }}><ScrollView showsVerticalScrollIndicator={false} className="flex-1" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
    <ArchiveTabHeader
      title="프로필"
      backgroundColor={FIELD_COLORS.foam}
    />
    <View className="px-7">
      {session ? (
        <View className="flex-row items-center py-7">
          <Image
            source={avatarUrl ? { uri: avatarUrl } : PROFILE_IMAGE}
            resizeMode="cover"
            style={{ width: 96, height: 96, borderRadius: 48 }}
          />
          <View className="ml-5 flex-1">
            <Text className="text-2xl font-black" style={{ color: FIELD_COLORS.ink }}>{name}</Text>
            {email ? (
              <Text className="mt-1 text-sm" style={{ color: FIELD_COLORS.ink, fontFamily: monoFont }}>@{email.split("@")[0]}</Text>
            ) : null}
            {memberSince ? (
              <Text className="mt-3 text-[11px] tracking-[2px]" style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}>{memberSince}</Text>
            ) : null}
          </View>
        </View>
      ) : (
        <GuestLoginCard onLogin={handleGoLogin} onSignUp={() => router.push("/(auth)/signup")} />
      )}
      <ArchiveRule />
      {session ? (
      <View className="flex-row py-5">
        {profileStats.map(({ label, value, segment }, index) => (
          <TouchableOpacity
            key={label}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${value}, 수집 화면에서 보기`}
            className={`flex-1 items-center ${index ? "border-l" : ""}`}
            style={{ borderColor: FIELD_COLORS.rule }}
            onPress={() =>
              router.push({
                pathname: "/(tabs)/encyclopedia",
                params: { segment },
              })
            }
          >
            <Text className="text-sm font-semibold" style={{ color: FIELD_COLORS.ink }}>{label}</Text>
            <Text style={{ color: FIELD_COLORS.ink, ...antonNumberStyle(40) }}>{value}</Text>
          </TouchableOpacity>
        ))}
      </View>
      ) : null}
      {session && yearReview ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${yearReview.year}년 한 해 낚시 기록 보기`}
          activeOpacity={0.88}
          onPress={() => router.push({ pathname: "/year-stats", params: { year: String(yearReview.year) } })}
          className="mb-5 flex-row items-stretch border"
          style={{ borderColor: FIELD_COLORS.ink, backgroundColor: FIELD_COLORS.cream }}
        >
          {/* 공유 카드와 같은 새벽 바다 사진에 연도를 얹어 한 해 카드로 이어지는 걸 보여 준다. */}
          <View className="w-[88px] items-center justify-end overflow-hidden pb-1.5" style={{ backgroundColor: FIELD_COLORS.photo }}>
            <Image source={YEAR_COVER} resizeMode="cover" style={{ position: "absolute", width: "100%", height: "100%" }} />
            <Text
              style={{
                color: FIELD_COLORS.cream,
                ...antonNumberStyle(26),
                textShadowColor: "rgba(11,39,48,0.55)",
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 6,
              }}
            >
              {yearReview.year}
            </Text>
          </View>
          <View className="flex-1 px-4 py-3.5">
            <Text className="text-[10px] tracking-[1.6px]" style={{ color: FIELD_COLORS.teal, fontFamily: monoFont }}>
              FISHING YEAR IN REVIEW
            </Text>
            <Text className="mt-1 text-[17px]" style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}>
              {yearReview.year} 나의 낚시 돌아보기
            </Text>
            <Text lineBreakStrategyIOS="hangul-word" className="mt-0.5 text-[12px]" style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}>
              출조·조과·최대어를 한 장의 카드로
            </Text>
          </View>
          <View className="justify-center pr-4">
            <FontAwesome name="long-arrow-right" size={20} color={FIELD_COLORS.ink} />
          </View>
        </TouchableOpacity>
      ) : null}
      {session ? <ArchiveRule /> : null}
      {session ? (
      <>
      <Text className="mb-1 mt-6 text-xl font-black" style={{ color: FIELD_COLORS.ink }}>나의 기록</Text>
      <ProfileRow
        icon="shopping-bag"
        label="미끼 상점"
        detail={baitUnavailable ? undefined : String(displayBalance(baitWallet))}
        detailUnit="미끼"
        onPress={() => router.push("/shop")}
      />
      {session && !friendsUnavailable ? (
        <ProfileRow
          icon="users"
          label="친구"
          detail={friends.incoming.length > 0 ? `+${friends.incoming.length}` : friends.friends.length > 0 ? String(friends.friends.length) : undefined}
          detailUnit={friends.incoming.length > 0 ? "요청" : "명"}
          onPress={() => router.push("/friends")}
        />
      ) : null}
      <ProfileRow
        icon="address-card-o"
        label="내 조과 카드"
        onPress={() =>
          router.push({
            pathname: "/(tabs)/encyclopedia",
            params: { segment: "cards" },
          })
        }
      />
      <ProfileRow icon="calendar-check-o" label="완료한 출조" onPress={() => router.push("/(tabs)/journal")} />
      <ProfileRow icon="map-marker" label="저장한 장소" onPress={() => router.push("/places")} />
      </>
      ) : null}
      <Text className="mb-1 mt-7 text-xl font-black" style={{ color: FIELD_COLORS.ink }}>{session ? "계정" : "앱 정보"}</Text>
      {session ? (
        <>
          <ProfileRow icon="user-o" label="프로필 수정" onPress={() => router.push("/settings/profile")} />
          <ProfileRow icon="bell-o" label="알림 설정" onPress={() => router.push("/settings/notifications")} />
          <ProfileRow icon="picture-o" label="사진 제공 관리" onPress={() => router.push("/settings/photo-contributions" as never)} />
        </>
      ) : null}
      <ProfileRow icon="shield" label="개인정보 처리방침" onPress={() => router.push("/privacy")} />
      {session ? <ProfileRow icon="sign-out" label="로그아웃" color={FIELD_COLORS.orange} onPress={() => void handleSignOut()} /> : null}
      {session ? <ProfileRow icon="user-times" label="계정 탈퇴" color={FIELD_COLORS.red} onPress={() => router.push("/account/delete")} /> : null}
    </View>
  </ScrollView></View>;
};

export default ProfileScreen;
