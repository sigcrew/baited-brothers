# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Add any project specific keep options here:

# 크래시 리포트의 줄 번호를 살린다(Play에 올리는 mapping.txt로 원래 이름을 복원).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# expo-notifications 의 자체 규칙 파일은 consumer 규칙으로 연결돼 있지 않다.
# 빼면 R8 이 NotificationContent 의 직렬화 메서드를 지워 알림 예약이
# NotSerializableException 으로 실패한다(오늘마음 앱에서 같은 버전으로 확인).
-keep class expo.modules.notifications.** { *; }


# Room 2.5 의 consumer 규칙은 클래스만 지키고 기본 생성자는 지키지 않는다.
# AGP 9 의 R8 은 그 생성자를 지워, WorkManager 가 앱 시작 때 WorkDatabase_Impl 을
# 만들지 못하고 "Failed to create an instance of class ...WorkDatabase" 로 죽는다.
-keep class * extends androidx.room.RoomDatabase { <init>(); }
