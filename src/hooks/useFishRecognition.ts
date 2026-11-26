import { useCallback, useRef, useState } from "react";
import { supabase } from "@/src/lib/supabase";
import type { Fish } from "@/src/hooks/useFishes";
import { toUserMessage, withTimeout } from "@/src/lib/appErrors";
import {
  normalizeRecognitionResponse,
  getRecognitionFunction,
  buildRecognitionAnalysis,
  type RecognitionResponse,
} from "@/src/lib/fishRecognition";
import { trackAnalyticsEvent } from "@/src/lib/analytics";
import { failureDiagnostics } from "@/src/lib/analyticsPolicy";

export type FishRecognitionCandidate = {
  fishId: string;
  confidence: number;
  reason: string;
};

type RecognizeInput = {
  imageBase64: string;
  mimeType?: string;
  fishes: Fish[];
};

export const useFishRecognition = () => {
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  // 다시 찍기로 분석이 겹칠 수 있다. 먼저 끝난 이전 요청이 스피너를 끄지 않도록
  // 진행 중인 요청 수로 관리한다.
  const inFlight = useRef(0);

  const recognize = useCallback(
    async ({
      imageBase64,
      mimeType = "image/jpeg",
      fishes,
    }: RecognizeInput) => {
      const startedAt = Date.now();
      const analysisId = `analysis-${startedAt}-${Math.random().toString(36).slice(2,12)}`;
      let metadata: RecognitionResponse["metadata"];
      inFlight.current += 1;
      setIsRecognizing(true);
      setError(null);
      void trackAnalyticsEvent("ai_analysis_started", {
        catalog_count: fishes.length,
      });

      try {
        const { data, error: invokeError } = await withTimeout(
          supabase.functions.invoke<RecognitionResponse>(getRecognitionFunction(__DEV__, process.env.EXPO_PUBLIC_FISH_RECOGNITION_FUNCTION), {
            body: {
              imageBase64,
              mimeType,
              catalog: fishes.slice(0, 80).map((fish) => ({
                id: fish.id,
                nameKo: fish.name_ko ?? fish.name,
                scientificName: fish.name,
                group: fish.collection_group,
                identificationFeatures: fish.identification_features,
                similarSpeciesNotes: fish.similar_species_notes,
              })),
            },
          }),
          60_000,
          "AI 판별 시간이 초과되었습니다.",
        );

        metadata = data?.metadata;
        if (invokeError) {
          const response = (invokeError as { context?: unknown }).context;
          if (
            response instanceof Response
          ) {
            try {
              const body = await response.clone().json();
              metadata = body?.metadata;
              if (
                body?.error_code === "ai_identification_quota_exceeded"
              ) {
                throw new Error(
                  "AI 추천은 24시간에 30회까지 사용할 수 있어요. 도감에서 직접 선택해 기록할 수 있습니다.",
                );
              }
            } catch (error) {
              if (
                error instanceof Error &&
                error.message.includes("24시간에 30회")
              ) {
                throw error;
              }
            }
          }
          throw invokeError;
        }

        const validFishIds = new Set(fishes.map((fish) => fish.id));
        const normalized = normalizeRecognitionResponse(data, validFishIds);

        void trackAnalyticsEvent(
          normalized.needsRetake || normalized.candidates.length === 0
            ? "ai_analysis_rejected"
            : "ai_analysis_succeeded",
          {
            duration_ms: Date.now() - startedAt,
            candidate_count: normalized.candidates.length,
            needs_retake: normalized.needsRetake,
          },
        );

        return {
          ...normalized,
          analysis: buildRecognitionAnalysis(analysisId, normalized, metadata, Date.now() - startedAt),
          error: null,
        };
      } catch (recognitionError) {
        const durationMs = Date.now() - startedAt;
        const normalized = new Error(
          toUserMessage(recognitionError, "AI 어종 추천에 실패했습니다."),
        );
        void trackAnalyticsEvent("ai_analysis_failed", {
          duration_ms: durationMs,
          failure_kind: normalized.message.includes("초과") ? "timeout" : "request",
          ...failureDiagnostics(recognitionError),
        });
        setError(normalized);
        return {
          analysis: buildRecognitionAnalysis(analysisId, {candidates:[],needsRetake:false,note:null}, metadata, durationMs, normalized.message.includes("초과") ? "timeout" : "request"),
          candidates: [] as FishRecognitionCandidate[],
          needsRetake: false,
          note: null,
          measuredLengthCm: null,
          error: normalized,
        };
      } finally {
        inFlight.current = Math.max(0, inFlight.current - 1);
        if (inFlight.current === 0) setIsRecognizing(false);
      }
    },
    [],
  );

  return { recognize, isRecognizing, error };
};
