import { useState } from "react";

type ImageSlot = "paper" | "brand" | "photo" | "stamp";

export type ShareCardImageEvents = (slot: ImageSlot) => {
  onLoad: () => void;
  onError: () => void;
};

const newLoad = (identity: string, revision: number) => ({
  identity,
  revision,
  loaded: new Set<ImageSlot>(),
  failed: false,
});

export const useShareCardImages = (identity: string, required: readonly ImageSlot[]) => {
  const [stored, setState] = useState(() => newLoad(identity, 0));
  // Reset before paint so the new selection cannot be shared with the previous readiness.
  const state = stored.identity === identity ? stored : newLoad(identity, stored.revision + 1);
  if (state !== stored) setState(state);

  const imageEvents: ShareCardImageEvents = (slot) => ({
    onLoad: () => setState((prev) => {
      if (prev.revision !== state.revision || prev.failed || prev.loaded.has(slot)) return prev;
      return { ...prev, loaded: new Set([...prev.loaded, slot]) };
    }),
    onError: () => setState((prev) =>
      prev.revision === state.revision && !prev.failed ? { ...prev, failed: true } : prev,
    ),
  });

  return {
    imageEvents,
    // Use as the card key to reload native images on a new selection or retry.
    revision: state.revision,
    ready: !state.failed && required.every((slot) => state.loaded.has(slot)),
    failed: state.failed,
    retry: () => setState((prev) => newLoad(prev.identity, prev.revision + 1)),
  };
};
