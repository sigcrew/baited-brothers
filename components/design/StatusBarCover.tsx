import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * 상태바(시계) 자리를 가리는 띠. 화면이 위로 스크롤될 때 내용이 시계 뒤로 비쳐 보이지 않게
 * ScrollView 바깥, 화면 맨 위에 고정한다. 색은 그 화면 머리의 배경색에 맞춘다.
 */
export const StatusBarCover = ({ color = "#FFFFFF" }: { color?: string }) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top, backgroundColor: color, zIndex: 10 }}
    />
  );
};
