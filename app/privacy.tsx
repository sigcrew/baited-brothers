import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBarCover } from "@/components/design/StatusBarCover";
import {
  FIELD_COLORS,
  bodyExtraBoldFont,
  bodyFont,
  monoFont,
} from "@/src/theme/fieldJournal";

const Section = ({ title, children }: { title: string; children: string }) => (
  <View className="border-b py-5" style={{ borderColor: FIELD_COLORS.rule }}>
    <Text
      className="text-lg"
      style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
    >
      {title}
    </Text>
    <Text lineBreakStrategyIOS="hangul-word"
      className="mt-3 text-sm leading-6"
      style={{ color: FIELD_COLORS.muted, fontFamily: bodyFont }}
    >
      {children}
    </Text>
  </View>
);

export default function PrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1" style={{ backgroundColor: FIELD_COLORS.foam }}>
    <ScrollView
      showsVerticalScrollIndicator={false}
      className="flex-1"
      style={{ backgroundColor: FIELD_COLORS.foam }}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: insets.bottom + 32,
        paddingHorizontal: 24,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="이전 화면으로 돌아가기" onPress={() => router.back()} className="py-3">
        <Text style={{ color: FIELD_COLORS.teal, fontFamily: bodyExtraBoldFont }}>
          ← 돌아가기
        </Text>
      </TouchableOpacity>
      <Text
        className="mt-4 text-[34px]"
        style={{ color: FIELD_COLORS.ink, fontFamily: bodyExtraBoldFont }}
      >
        개인정보 처리방침
      </Text>
      <Text
        className="mt-2 text-[10px] tracking-[1.2px]"
        style={{ color: FIELD_COLORS.muted, fontFamily: monoFont }}
      >
        EFFECTIVE · 2026.09.10
      </Text>
      <Section title="수집하는 정보">
        계정 이메일과 로그인 제공자 정보, 사용자가 기록한 출조·조과·메모,
        촬영 사진, 사용자가 위치 인증을 선택한 경우 촬영 시점의 위치 정보,
        사진 보관함에서 조과 사진을 선택한 경우 해당 사진에 포함된 촬영 위치와
        시각, 앱 버전·운영체제와 기능 이용 기록(AI 처리 결과, 도감·카드 열람,
        출조·조과 변경)을 처리합니다. 이용 기록에는 사진, 좌표, 메모, 이메일을
        중복 저장하지 않습니다.
      </Section>
      <Section title="이용 목적">
        로그인과 계정 관리, 출조 및 조과 기록 보관, 도감 해금, 사진 기반 어종
        후보 추천, 오류 대응, 서비스 안정성·사용 흐름 개선, AI 및 저장 용량
        운영을 위해 사용합니다.
      </Section>
      <Section title="선택형 판별 개선 자료 제공">
        사용자가 사진마다 별도로 동의한 경우에만 해당 사진, AI 후보·점수·판단 이유·처리 결과·모델 정보, 이후 저장·수정한 어종 선택 및 동의 시각을 어종 판별 품질 검토에 사용합니다. 저장하지 않은 실패 사진도 사용자가 직접 제공한 경우에만 포함합니다. 위치·메모는 개선 자료에 별도로 수집하지 않습니다. 선택한 어종은 미검수 참고 정보로 취급하며, 사진을 공개하거나 자동 학습에 사용하지 않습니다. 개선 자료는 최대 90일 보관합니다. 사진 제공 관리에서 언제든 철회·삭제할 수 있으며 원래 조과 기록은 유지됩니다. 연결된 조과를 삭제하면 해당 제공 자료도 검토 대상에서 제외하고 순차 삭제합니다. 계정 탈퇴 시 함께 삭제합니다. 제공하지 않아도 일반 판별·기록 기능을 사용할 수 있습니다.
      </Section>
      <Section title="외부 처리자">
        인증·데이터베이스·파일 저장에는 Supabase를 사용하며, 사진 기반 어종 후보
        추천과 이용 기록 저장에도 Supabase를 사용합니다. AI 추천 시 사진과 도감
        후보 정보가 Anthropic API로 전송될 수 있습니다.
        Apple·Google 로그인을 선택하면 해당 제공자의 인증 절차가 적용됩니다.
        외부 처리자가 서비스 제공 과정에서 처리하는 개인정보에는 본 방침과 적용
        법령이 요구하는 수준과 동등한 개인정보 보호 조치를 적용하도록 요구합니다.
      </Section>
      <Section title="보관 및 삭제">
        계정이 유지되는 동안 출조·조과와 업로드 사진을 보관합니다. 원본 기능 이용
        기록은 최대 90일 후 삭제하며, 이후에는 사용자를 식별할 수 없는 기간별
        집계만 남길 수 있습니다. 계정 탈퇴 시 계정에 연결된 기록, 사진과 원본
        이용 기록을 삭제합니다. 법령상 보관 의무가 있는 경우에는 해당 기간 동안
        별도로 보관할 수 있습니다.
      </Section>
      <Section title="권한 사용">
        카메라는 조과 촬영에, 사진 보관함은 사용자가 선택한 조과·출조 커버·프로필
        사진 접근과 사용자가 요청한 조과 사진 저장에 사용합니다. 조과 사진을
        선택하면 해당 사진의 촬영 위치와 시각을 연안 인증에 사용하며, 선택하지 않은
        사진의 내용이나 위치는 수집하지 않습니다. 기기 위치는 사용자가 허용한 경우
        인앱 촬영 시점 조과 인증에만 사용합니다. 위치가 없어도 사진 분석과 일반 기록
        저장을 계속할 수 있습니다.
      </Section>
      <Section title="사용자 권리와 문의">
        사용자는 앱에서 자신의 기록을 수정·삭제할 수 있습니다. 개인정보 관련
        문의와 권리 행사는 운영 주체 SIGCREW의 지원 이메일
        (sigcrew@sigcrew.com)을 통해 요청할 수 있습니다.
      </Section>
    </ScrollView>
    <StatusBarCover color={FIELD_COLORS.foam} />
    </View>
  );
}
