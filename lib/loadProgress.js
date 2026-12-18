"use client";
import { useSyncExternalStore } from "react";

const INITIAL_STATE = { progress: 0, active: false, heroReady: false };

let state = INITIAL_STATE;
const listeners = new Set();

export function setLoadProgress(next) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

export function resetLoadProgress() {
  state = INITIAL_STATE;
  listeners.forEach((l) => l());
}

function subscribe(cb) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useLoadProgress() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL_STATE
  );
}
