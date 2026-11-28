import { Redirect, useLocalSearchParams } from "expo-router";

import { isCompleteFriendCode, normalizeFriendCode } from "@/src/lib/friends";

/** 공유 링크(/open)의 도착점. 친구 초대 링크(?friend=코드)면 친구 화면을 코드가 채워진 채 연다. */
const OpenApp = () => {
  const { friend } = useLocalSearchParams<{ friend?: string }>();
  if (typeof friend === "string" && isCompleteFriendCode(friend)) {
    return <Redirect href={{ pathname: "/friends", params: { code: normalizeFriendCode(friend) } }} />;
  }
  return <Redirect href="/" />;
};

export default OpenApp;
