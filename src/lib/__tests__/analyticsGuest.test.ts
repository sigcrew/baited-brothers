jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-crypto", () => ({
  randomUUID: jest.fn(() => "0f8fad5b-d9cb-469f-a165-70867728950e"),
}));
jest.mock("expo-constants", () => ({
  expoConfig: { version: "1.2.3", ios: { buildNumber: "45" } },
}));

const mockInsert = jest.fn();
const mockGetSession = jest.fn();
const mockProfile = jest.fn();
jest.mock("@/src/lib/supabase", () => ({
  supabase: {
    auth: { getSession: () => mockGetSession() },
    from: (table: string) =>
      table === "analytics_events"
        ? { insert: (payload: unknown) => mockInsert(payload) }
        : {
            select: () => ({
              eq: () => ({ maybeSingle: () => mockProfile() }),
            }),
          },
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";

import { trackAnalyticsEvent } from "@/src/lib/analytics";
import {
  ANALYTICS_DEVICE_EXCLUDED_KEY,
  ANALYTICS_GUEST_ID_KEY,
  getAnalyticsGuestId,
  resetAnalyticsGuestCacheForTests,
} from "@/src/lib/analyticsGuest";
import { GUEST_ANALYTICS_EVENT_NAMES } from "@/src/lib/analyticsPolicy";

const GUEST_ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const globals = globalThis as unknown as { __DEV__: boolean };

const signedOut = () => mockGetSession.mockResolvedValue({ data: { session: null } });
const signedIn = (id: string) =>
  mockGetSession.mockResolvedValue({ data: { session: { user: { id } } } });

beforeEach(async () => {
  await AsyncStorage.clear();
  resetAnalyticsGuestCacheForTests();
  mockInsert.mockReset().mockResolvedValue({ error: null });
  mockGetSession.mockReset();
  mockProfile.mockReset().mockResolvedValue({ data: { analytics_excluded: false }, error: null });
  globals.__DEV__ = false;
});

afterAll(() => {
  globals.__DEV__ = true;
});

describe("getAnalyticsGuestId", () => {
  it("creates one id per install and reuses it", async () => {
    expect(await getAnalyticsGuestId()).toBe(GUEST_ID);
    expect(await AsyncStorage.getItem(ANALYTICS_GUEST_ID_KEY)).toBe(GUEST_ID);

    resetAnalyticsGuestCacheForTests();
    await AsyncStorage.setItem(ANALYTICS_GUEST_ID_KEY, "11111111-2222-3333-4444-555555555555");
    expect(await getAnalyticsGuestId()).toBe("11111111-2222-3333-4444-555555555555");
  });

  it("replaces a stored value the database would reject", async () => {
    await AsyncStorage.setItem(ANALYTICS_GUEST_ID_KEY, "not a valid id!");
    expect(await getAnalyticsGuestId()).toBe(GUEST_ID);
  });
});

describe("trackAnalyticsEvent for guests", () => {
  it("records a signed-out visit against the guest id with no user", async () => {
    signedOut();
    expect(await trackAnalyticsEvent("app_opened", { signed_in: false })).toBe(true);
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: null,
        guest_id: GUEST_ID,
        event_name: "app_opened",
        properties: { signed_in: false },
        app_version: "1.2.3",
      }),
    );
  });

  it("does not send events a guest cannot reach", async () => {
    signedOut();
    expect(await trackAnalyticsEvent("catch_created")).toBe(false);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("keeps development builds out of guest traffic", async () => {
    globals.__DEV__ = true;
    signedOut();
    expect(await trackAnalyticsEvent("app_opened")).toBe(false);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("carries the guest id on signed-in events so a sign-up can be linked", async () => {
    signedIn("user-1");
    expect(await trackAnalyticsEvent("catch_created")).toBe(true);
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-1", guest_id: GUEST_ID }),
    );
  });

  it("stops guest events on a device that used an excluded account", async () => {
    mockProfile.mockResolvedValue({ data: { analytics_excluded: true }, error: null });
    signedIn("staff-1");
    expect(await trackAnalyticsEvent("app_opened")).toBe(false);
    await Promise.resolve();
    expect(await AsyncStorage.getItem(ANALYTICS_DEVICE_EXCLUDED_KEY)).toBe("1");

    signedOut();
    expect(await trackAnalyticsEvent("app_opened")).toBe(false);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});

describe("guest insert policy", () => {
  it("allows exactly the events the app sends for guests", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require("fs") as typeof import("fs");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require("path") as typeof import("path");
    const dir = path.join(__dirname, "../../../supabase/migrations");
    const latest = fs
      .readdirSync(dir)
      .filter((name) => fs.readFileSync(path.join(dir, name), "utf8").includes('"analytics_events_insert_guest"'))
      .sort()
      .pop()!;
    const sql = fs.readFileSync(path.join(dir, latest), "utf8");
    const policy = sql.slice(sql.indexOf('create policy "analytics_events_insert_guest"'));
    const list = policy.match(/event_name in \(([^)]*)\)/)![1];
    const allowed = [...list.matchAll(/'([a-z_]+)'/g)].map((match) => match[1]);
    expect(allowed.sort()).toEqual([...GUEST_ANALYTICS_EVENT_NAMES].sort());
  });
});
