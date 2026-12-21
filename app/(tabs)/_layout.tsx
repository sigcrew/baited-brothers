import { Tabs } from "expo-router";
import { useArchiveTabBarStyle } from "@/components/navigation/useArchiveTabBarStyle";

import { ArchiveTabIcon } from "@/components/navigation/ArchiveTabIcon";
import { FIELD_COLORS, bodySemiBoldFont } from "@/src/theme/fieldJournal";

const TabLayout = () => {
  // 로그인하지 않아도 탭을 둘러볼 수 있다. 기록·출조·즐겨찾기는 각 화면에서 로그인을 요청한다.
  const tabBarStyle = useArchiveTabBarStyle();
  const tabBarIconMarginBottom = 3;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: FIELD_COLORS.teal,
        tabBarInactiveTintColor: FIELD_COLORS.inactive,
        headerShown: false,
        tabBarStyle,
        tabBarIconStyle: { marginTop: 1, marginBottom: tabBarIconMarginBottom },
        tabBarLabelStyle: {
          fontSize: 12,
          lineHeight: 16,
          fontFamily: bodySemiBoldFont,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "홈",
          tabBarIcon: ({ focused }) => <ArchiveTabIcon name="home" color={focused ? FIELD_COLORS.teal : FIELD_COLORS.inactive} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="journal"
        options={{
          title: "일지",
          tabBarIcon: ({ focused }) => <ArchiveTabIcon name="journal" color={focused ? FIELD_COLORS.teal : FIELD_COLORS.inactive} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: "지도",
          tabBarStyle: {
            ...tabBarStyle,
            position: "absolute",
            backgroundColor: "rgba(255, 255, 255, 0.94)",
          },
          tabBarIcon: ({ focused }) => <ArchiveTabIcon name="map" color={focused ? FIELD_COLORS.teal : FIELD_COLORS.inactive} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="encyclopedia"
        options={{
          title: "수집",
          tabBarIcon: ({ focused }) => <ArchiveTabIcon name="collection" color={focused ? FIELD_COLORS.teal : FIELD_COLORS.inactive} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "프로필",
          tabBarIcon: ({ focused }) => <ArchiveTabIcon name="profile" color={focused ? FIELD_COLORS.teal : FIELD_COLORS.inactive} focused={focused} />,
        }}
      />
    </Tabs>
  );
};

export default TabLayout;
