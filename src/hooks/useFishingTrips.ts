import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/src/lib/supabase";
import { useAuth } from "@/src/contexts/AuthContext";
import type { Tables, TablesInsert, TablesUpdate } from "@/src/types/database";
import { optimizeUserPhoto } from "@/src/lib/optimizeUserPhoto";
import {
  createSignedUserMediaUrls,
  removeUserMedia,
  uploadUserPhotoVariants,
} from "@/src/lib/userMedia";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import {
  cancelTripReminder,
  scheduleTripReminder,
  syncTripReminders,
} from "@/src/lib/tripNotifications";
import { createSharedResource } from "@/src/lib/sharedResource";
import { makeTripCompletionPatch, supportsTripJournal, tripJournalPatch, type TripCompletionMode, type TripJournalDraft } from "@/src/lib/tripCompletion";

export type FishingTrip = Tables<"fishing_trips"> & {
  cover_thumbnail_url?: string | null;
};

export type CreateTripInput = {
  spotName: string;
  spotLatitude?: number | null;
  spotLongitude?: number | null;
  scheduledAt: Date;
  memo?: string;
  coverImage?: TripCoverImage;
};

export type UpdateTripInput = Omit<CreateTripInput, "coverImage"> & {
  coverImage?: TripCoverImage;
  removeCover?: boolean;
  journal?: TripJournalDraft;
};

export type TripCoverImage = {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
};

const uploadTripCover = async (userId: string, image: TripCoverImage) => {
  const optimized = await optimizeUserPhoto({
    uri: image.uri,
    width: image.width,
    height: image.height,
    maxDimension: 1280,
    compress: 0.75,
  });
  return uploadUserPhotoVariants({
    userId,
    folder: "trips",
    photo: optimized,
  });
};

const EMPTY_TRIPS: FishingTrip[] = [];

export const tripsResource = createSharedResource<FishingTrip[]>({
  name: "fishing_trips",
  load: async (userId) => {
    const { data, error: fetchError } = await supabase
      .from("fishing_trips")
      .select("*")
      .eq("user_id", userId)
      .order("scheduled_at", { ascending: true });
    if (fetchError) throw fetchError;
    const rows = data ?? [];
    try {
      const signedUrls = await createSignedUserMediaUrls(
        rows.flatMap((trip) => [trip.cover_image_path, trip.cover_thumbnail_path]),
      );
      return rows.map((trip) => ({
        ...trip,
        cover_image_url:
          (trip.cover_image_path ? signedUrls.get(trip.cover_image_path) : null) ??
          trip.cover_image_url,
        cover_thumbnail_url:
          (trip.cover_thumbnail_path ? signedUrls.get(trip.cover_thumbnail_path) : null) ??
          null,
      }));
    } catch (signError) {
      console.warn("trip cover signing failed", signError);
      return rows;
    }
  },
});

type UseFishingTripsOptions = {
  autoFetch?: boolean;
  /**
   * 예정 출조와 OS 알림 예약을 맞춘다. 훅이 여러 화면에 마운트되므로 앱에서 항상
   * 떠 있는 한 곳(홈 탭)만 켠다. CRUD 직후 예약/취소는 옵션과 무관하게 수행한다.
   */
  syncReminders?: boolean;
};

export const useFishingTrips = ({
  autoFetch = true,
  syncReminders = false,
}: UseFishingTripsOptions = {}) => {
  const { session } = useAuth();
  const userId = session?.user?.id;

  const {
    data: trips,
    isLoading,
    isRefreshing,
    error,
  } = tripsResource.useSharedResource(userId ?? null, EMPTY_TRIPS, { autoFetch });
  const [isSaving, setIsSaving] = useState(false);

  // CRUD 뒤 전체 목록을 다시 받는다. 같은 사용자를 보는 다른 화면도 함께 갱신된다.
  const fetchTrips = useCallback(
    async (_isRefresh = false) => {
      if (!userId) return;
      await tripsResource.refetch(userId);
    },
    [userId],
  );

  const plannedTrips = useMemo(
    () => trips.filter((trip) => trip.status === "planned"),
    [trips]
  );

  const recentDoneTrips = useMemo(
    () =>
      trips
        .filter((trip) => trip.status === "done")
        .sort((a, b) => {
          const aTime = a.completed_at ?? a.scheduled_at;
          const bTime = b.completed_at ?? b.scheduled_at;
          return bTime.localeCompare(aTime);
        })
        .slice(0, 5),
    [trips]
  );

  useEffect(() => {
    if (!syncReminders || !autoFetch || isLoading || !userId) return;
    void syncTripReminders(plannedTrips.map((trip) => ({
      id: trip.id,
      spotName: trip.spot_name,
      scheduledAt: trip.scheduled_at,
    }))).catch(() => undefined);
  }, [autoFetch, isLoading, plannedTrips, syncReminders, userId]);

  const createTrip = useCallback(
    async (input: CreateTripInput) => {
      if (!userId) {
        return { error: new Error("로그인이 필요합니다.") };
      }

      const spotName = input.spotName.trim();
      if (!spotName) {
        return { error: new Error("낚시터 이름을 입력해 주세요.") };
      }

      setIsSaving(true);
      let uploadedPaths: string[] = [];
      let createdTrip: Tables<"fishing_trips"> | null = null;

      try {
        const uploadedCover = input.coverImage
          ? await uploadTripCover(userId, input.coverImage)
          : null;
        uploadedPaths = uploadedCover
          ? [uploadedCover.imagePath, uploadedCover.thumbnailPath]
          : [];

        const payload: TablesInsert<"fishing_trips"> = {
          user_id: userId,
          spot_name: spotName,
          spot_lat: input.spotLatitude ?? null,
          spot_lng: input.spotLongitude ?? null,
          scheduled_at: input.scheduledAt.toISOString(),
          memo: input.memo?.trim() ? input.memo.trim() : null,
          status: "planned",
          cover_image_url: null,
          cover_image_path: uploadedCover?.imagePath ?? null,
          cover_thumbnail_path: uploadedCover?.thumbnailPath ?? null,
        };

        const { data: insertedTrip, error: insertError } = await supabase
          .from("fishing_trips")
          .insert(payload)
          .select("*")
          .single();

        if (insertError) throw insertError;
        createdTrip = insertedTrip;
        void trackAnalyticsEvent("trip_created", {
          has_note: Boolean(input.memo?.trim()),
          has_cover: Boolean(uploadedCover),
          days_until_trip: Math.max(
            0,
            Math.ceil((input.scheduledAt.getTime() - Date.now()) / 86_400_000),
          ),
        });
      } catch (createError) {
        await removeUserMedia(uploadedPaths);
        return {
          error: createError instanceof Error
            ? createError
            : new Error("출조 일정을 저장하지 못했습니다."),
        };
      } finally {
        setIsSaving(false);
      }

      if (createdTrip) {
        void scheduleTripReminder({
          id: createdTrip.id,
          spotName: createdTrip.spot_name,
          scheduledAt: createdTrip.scheduled_at,
        }).catch(() => undefined);
      }

      if (autoFetch) await fetchTrips(true);
      return { error: null };
    },
    [autoFetch, userId, fetchTrips]
  );

  const updateTripCover = useCallback(
    async (tripId: string, image: TripCoverImage) => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };

      const trip = trips.find((item) => item.id === tripId);
      if (!trip) return { error: new Error("출조 일정을 찾지 못했습니다.") };

      setIsSaving(true);
      let uploadedPaths: string[] = [];

      try {
        const uploadedCover = await uploadTripCover(userId, image);
        uploadedPaths = [uploadedCover.imagePath, uploadedCover.thumbnailPath];

        const { error: updateError } = await supabase
          .from("fishing_trips")
          .update({
            cover_image_url: null,
            cover_image_path: uploadedCover.imagePath,
            cover_thumbnail_path: uploadedCover.thumbnailPath,
          })
          .eq("id", tripId)
          .eq("user_id", userId);

        if (updateError) throw updateError;

        void trackAnalyticsEvent("trip_updated", {
          cover_changed: true,
        });

        await removeUserMedia([
          trip.cover_image_path,
          trip.cover_thumbnail_path,
        ]);
        await fetchTrips(true);
        return { error: null };
      } catch (updateError) {
        await removeUserMedia(uploadedPaths);
        return {
          error: updateError instanceof Error
            ? updateError
            : new Error("커버 사진을 변경하지 못했습니다."),
        };
      } finally {
        setIsSaving(false);
      }
    },
    [fetchTrips, trips, userId]
  );

  const removeTripCover = useCallback(
    async (tripId: string) => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };

      const trip = trips.find((item) => item.id === tripId);
      if (!trip) return { error: new Error("출조 일정을 찾지 못했습니다.") };

      setIsSaving(true);
      try {
        const { error: updateError } = await supabase
          .from("fishing_trips")
          .update({
            cover_image_url: null,
            cover_image_path: null,
            cover_thumbnail_path: null,
          })
          .eq("id", tripId)
          .eq("user_id", userId);

        if (updateError) throw updateError;
        void trackAnalyticsEvent("trip_updated", { cover_changed: true });
        await removeUserMedia([
          trip.cover_image_path,
          trip.cover_thumbnail_path,
        ]);
        await fetchTrips(true);
        return { error: null };
      } catch (removeError) {
        return {
          error: removeError instanceof Error
            ? removeError
            : new Error("기본 커버로 되돌리지 못했습니다."),
        };
      } finally {
        setIsSaving(false);
      }
    },
    [fetchTrips, trips, userId]
  );

  const updateTrip = useCallback(
    async (tripId: string, input: UpdateTripInput) => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };

      const trip = trips.find((item) => item.id === tripId);
      if (!trip) return { error: new Error("출조 일정을 찾지 못했습니다.") };

      const spotName = input.spotName.trim();
      if (!spotName) return { error: new Error("낚시터 이름을 입력해 주세요.") };

      setIsSaving(true);
      let uploadedPaths: string[] = [];

      try {
        const uploadedCover = input.coverImage
          ? await uploadTripCover(userId, input.coverImage)
          : null;
        uploadedPaths = uploadedCover
          ? [uploadedCover.imagePath, uploadedCover.thumbnailPath]
          : [];

        const payload: TablesUpdate<"fishing_trips"> = {
          spot_name: spotName,
          spot_lat: input.spotLatitude === undefined ? trip.spot_lat : input.spotLatitude,
          spot_lng: input.spotLongitude === undefined ? trip.spot_lng : input.spotLongitude,
          scheduled_at: input.scheduledAt.toISOString(),
          memo: input.memo?.trim() ? input.memo.trim() : null,
          ...(supportsTripJournal(trip) ? tripJournalPatch(trip.status, input.journal) : {}),
          ...(input.removeCover
            ? {
                cover_image_url: null,
                cover_image_path: null,
                cover_thumbnail_path: null,
              }
            : {}),
          ...(uploadedCover
            ? {
                cover_image_url: null,
                cover_image_path: uploadedCover.imagePath,
                cover_thumbnail_path: uploadedCover.thumbnailPath,
              }
            : {}),
        };

        const { error: updateError } = await supabase
          .from("fishing_trips")
          .update(payload)
          .eq("id", tripId)
          .eq("user_id", userId);

        if (updateError) throw updateError;

        void trackAnalyticsEvent("trip_updated", {
          has_note: Boolean(input.memo?.trim()),
          has_location: input.spotLatitude != null && input.spotLongitude != null,
          cover_changed: Boolean(uploadedCover || input.removeCover),
        });

        if (uploadedCover || input.removeCover) {
          await removeUserMedia([
            trip.cover_image_path,
            trip.cover_thumbnail_path,
          ]);
        }
      } catch (updateError) {
        await removeUserMedia(uploadedPaths);
        return {
          error: updateError instanceof Error
            ? updateError
            : new Error("출조 일정을 수정하지 못했습니다."),
        };
      } finally {
        setIsSaving(false);
      }

      if (trip.status === "planned") {
        void scheduleTripReminder({
          id: tripId,
          spotName,
          scheduledAt: input.scheduledAt,
        }).catch(() => undefined);
      }

      await fetchTrips(true);
      return { error: null };
    },
    [fetchTrips, trips, userId]
  );

  const deleteTrip = useCallback(
    async (tripId: string) => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };

      const trip = trips.find((item) => item.id === tripId);
      if (!trip) return { error: new Error("출조 일정을 찾지 못했습니다.") };

      setIsSaving(true);
      try {
        const { error: deleteError } = await supabase
          .from("fishing_trips")
          .delete()
          .eq("id", tripId)
          .eq("user_id", userId);

        if (deleteError) throw deleteError;

        await cancelTripReminder(tripId);

        await removeUserMedia([
          trip.cover_image_path,
          trip.cover_thumbnail_path,
        ]);
        void trackAnalyticsEvent("trip_deleted", { previous_status: trip.status });
      } catch (deleteError) {
        return {
          error: deleteError instanceof Error
            ? deleteError
            : new Error("출조 일정을 삭제하지 못했습니다."),
        };
      } finally {
        setIsSaving(false);
      }

      await fetchTrips(true);
      return { error: null };
    },
    [fetchTrips, trips, userId]
  );

  const markDone = useCallback(
    async (tripId: string, mode: TripCompletionMode = "done") => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };
      setIsSaving(true);
      try {
        const { data, error: updateError } = await supabase
          .from("fishing_trips")
          .update(makeTripCompletionPatch(mode))
          .eq("id", tripId)
          .eq("user_id", userId)
          .eq("status", "planned")
          .select("id")
          .maybeSingle();
        if (updateError) return { error: updateError as Error };
        if (!data) {
          await fetchTrips(true);
          return { error: new Error("이미 완료되었거나 더 이상 예정 상태가 아닌 출조예요.") };
        }
        // The DB write already succeeded. A local reminder error must not prompt a repeat write.
        void cancelTripReminder(tripId).catch(() => undefined);
        void trackAnalyticsEvent("trip_completed");
        await fetchTrips(true);
        return { error: null };
      } finally {
        setIsSaving(false);
      }
    },
    [fetchTrips, userId]
  );

  const cancelTrip = useCallback(
    async (tripId: string) => {
      if (!userId) return { error: new Error("로그인이 필요합니다.") };
      setIsSaving(true);
      const { error: updateError } = await supabase
        .from("fishing_trips")
        .update({
          status: "canceled",
          completed_at: null,
        })
        .eq("id", tripId)
        .eq("user_id", userId);

      setIsSaving(false);

      if (updateError) {
        return { error: updateError as Error };
      }

      await cancelTripReminder(tripId);
      void trackAnalyticsEvent("trip_canceled");
      await fetchTrips(true);
      return { error: null };
    },
    [fetchTrips, userId]
  );

  return {
    trips,
    plannedTrips,
    recentDoneTrips,
    isLoading,
    isRefreshing,
    isSaving,
    error,
    isLoggedIn: Boolean(userId),
    refetch: () => fetchTrips(true),
    createTrip,
    updateTrip,
    updateTripCover,
    removeTripCover,
    deleteTrip,
    markDone,
    cancelTrip,
  };
};
