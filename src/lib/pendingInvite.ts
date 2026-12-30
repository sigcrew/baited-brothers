/**
 * 로그인하지 않은 사람이 초대 링크(친구 코드·대결 코드)로 들어왔을 때, 로그인을 마친 뒤
 * 같은 화면으로 코드와 함께 돌려보내기 위해 잠시 들고 있는 값. 앱을 끄면 사라진다.
 */
export type PendingInvite = { pathname: "/friends" | "/duels"; code: string };

let pending: PendingInvite | null = null;

export const setPendingInvite = (invite: PendingInvite | null) => {
  pending = invite;
};

export const takePendingInvite = () => {
  const invite = pending;
  pending = null;
  return invite;
};
