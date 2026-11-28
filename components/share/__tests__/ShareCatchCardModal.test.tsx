import React, { act } from "react";
import { Image } from "react-native";
import TestRenderer from "react-test-renderer";

import { ShareCatchCardModal } from "@/components/share/ShareCatchCardModal";
import type { ShareCatchData } from "@/src/lib/shareCard";

const mockCapture = jest.fn();
const mockShareOpen = jest.fn();
const mockAlert = jest.fn();

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("react-native-view-shot", () => {
  const ReactModule = require("react") as typeof React;
  const { View } = require("react-native") as typeof import("react-native");

  return {
    __esModule: true,
    default: ReactModule.forwardRef(
      ({ children }: { children: React.ReactNode }, ref) => {
        ReactModule.useImperativeHandle(ref, () => ({
          capture: mockCapture,
        }));
        return <View>{children}</View>;
      },
    ),
  };
});

jest.mock("react-native-share", () => ({
  default: { open: (...args: unknown[]) => mockShareOpen(...args) },
  open: (...args: unknown[]) => mockShareOpen(...args),
}));

const mockClaimShareBait = jest.fn(async () => 3);
const mockToast = jest.fn();

let mockTheme = "dawn";

jest.mock("@/components/share/CardThemePicker", () => ({
  CardThemePicker: () => null,
  useSelectedCardTheme: () => ({ themeId: mockTheme, select: jest.fn() }),
}));

jest.mock("@/src/hooks/useBaitWallet", () => ({
  useBaitWallet: () => ({ claimShareBait: mockClaimShareBait }),
}));

jest.mock("@/src/contexts/FieldNoticeContext", () => ({
  useFieldNotice: () => ({ alert: mockAlert, toast: mockToast }),
}));

jest.mock("@/src/lib/analytics", () => ({
  trackAnalyticsEvent: jest.fn(),
}));

const item = {
  id: "catch-1",
  imageSource: { uri: "https://example.com/fish.png" },
  fishName: "넙치",
  scientificName: "Paralichthys olivaceus",
  sizeCm: 42,
  caughtAt: "2026-08-01T00:00:00.000Z",
  regionLabel: "충남",
  verificationStatus: "verified",
} satisfies ShareCatchData;

const getImages = (renderer: TestRenderer.ReactTestRenderer) => renderer.root.findAllByType(Image);
const getShare = (renderer: TestRenderer.ReactTestRenderer) =>
  renderer.root.findByProps({ accessibilityLabel: "이미지로 공유하기" });
const loadImages = async (images: ReturnType<typeof getImages>) => {
  await act(async () => { images.forEach((image) => image.props.onLoad?.({})); });
};
const modal = () => <ShareCatchCardModal item={item} visible onClose={jest.fn()} source="archive" />;

describe("ShareCatchCardModal", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTheme = "dawn";
  });

  it("공유 버튼 연속 터치에도 캡처와 시스템 공유를 한 번만 실행한다", async () => {
    mockCapture.mockResolvedValue("file:///tmp/share.png");
    mockShareOpen.mockResolvedValue({ success: true });
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <ShareCatchCardModal
          item={item}
          visible
          onClose={jest.fn()}
          source="archive"
        />,
      );
    });

    await loadImages(getImages(renderer!));
    const share = renderer!.root.findByProps({
      accessibilityLabel: "이미지로 공유하기",
    });
    await act(async () => {
      let first: Promise<void>;
      let second: Promise<void>;
      first = share.props.onPress();
      second = share.props.onPress();
      await Promise.all([first, second]);
    });
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockAlert).not.toHaveBeenCalled();
    expect(mockShareOpen).toHaveBeenCalledTimes(1);
    // 실제로 공유했으니 하루 한 번 공유 미끼를 받고 알려 준다.
    expect(mockClaimShareBait).toHaveBeenCalledTimes(1);
    expect(mockToast).toHaveBeenCalledWith("공유 미끼 +3");
    act(() => renderer!.unmount());
  });

  it("공유 창을 그냥 닫으면 미끼를 받지 않는다", async () => {
    mockClaimShareBait.mockClear();
    mockCapture.mockResolvedValue("file:///tmp/share.png");
    mockShareOpen.mockResolvedValue({ success: false, dismissedAction: true });
    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = TestRenderer.create(
        <ShareCatchCardModal item={item} visible onClose={jest.fn()} source="archive" />,
      );
    });
    await loadImages(getImages(renderer!));
    const share = renderer!.root.findByProps({ accessibilityLabel: "이미지로 공유하기" });
    await act(async () => {
      await share.props.onPress();
    });
    expect(mockClaimShareBait).not.toHaveBeenCalled();
    act(() => renderer!.unmount());
  });

  it("이전 테마의 완료 콜백이나 일부 이미지로는 공유하지 않는다", async () => {
    mockCapture.mockResolvedValue("file:///tmp/share.png");
    mockShareOpen.mockResolvedValue({ success: false });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(modal()); });
    const captureTooSoon = getShare(renderer).props.onPress;
    expect(getShare(renderer).props.disabled).toBe(true);
    await act(async () => { await captureTooSoon(); });
    expect(mockCapture).not.toHaveBeenCalled();

    const oldCallbacks = getImages(renderer).map((image) => image.props.onLoad);
    mockTheme = "pirate";
    await act(async () => renderer.update(modal()));
    await act(async () => { oldCallbacks.forEach((load) => load?.({})); });
    const [paper, ...otherImages] = getImages(renderer);
    await loadImages(otherImages);
    expect(getShare(renderer).props.disabled).toBe(true);
    await loadImages([paper]);
    expect(getShare(renderer).props.disabled).toBe(false);
    await act(async () => { await getShare(renderer).props.onPress(); });
    expect(mockCapture).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it("이미지 오류는 공유하지 않고 다시 불러올 수 있다", async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { renderer = TestRenderer.create(modal()); });
    const paper = getImages(renderer)[0];
    const staleLoad = paper.props.onLoad;
    await act(async () => paper.props.onError?.({}));
    expect(getShare(renderer).props.disabled).toBe(true);
    const retry = renderer.root.findByProps({accessibilityLabel: "카드 이미지 다시 불러오기"});
    await act(async () => retry.props.onPress());
    await act(async () => staleLoad?.({}));
    await loadImages(getImages(renderer).slice(1));
    expect(getShare(renderer).props.disabled).toBe(true);
    await loadImages(getImages(renderer).slice(0, 1));
    expect(getShare(renderer).props.disabled).toBe(false);
    expect(mockCapture).not.toHaveBeenCalled();
    await act(async () => renderer.unmount());
  });

});
