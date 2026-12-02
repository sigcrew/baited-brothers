import { Redirect, useLocalSearchParams } from "expo-router";

import { isCompleteDuelCode, normalizeDuelCode } from "@/src/lib/duels";
import { isCompleteFriendCode, normalizeFriendCode } from "@/src/lib/friends";

/**
 * 공유 링크(/open)의 도착점. 친구 초대 링크(?friend=코드)면 친구 화면을,
 * 대결 QR(?duel=코드)을 폰 카메라로 찍었으면 대결 화면을 코드가 채워진 채 연다.
 */
const OpenApp = () => {
  const { friend, duel } = useLocalSearchParams<{ friend?: string; duel?: string }>();
  if (typeof friend === "string" && isCompleteFriendCode(friend)) {
    return <Redirect href={{ pathname: "/friends", params: { code: normalizeFriendCode(friend) } }} />;
  }
  if (typeof duel === "string" && isCompleteDuelCode(duel)) {
    return <Redirect href={{ pathname: "/duels", params: { code: normalizeDuelCode(duel) } }} />;
  }
  return <Redirect href="/" />;
};

export default OpenApp;
