import { create } from "zustand";
import { persist } from "zustand/middleware";

// 当日運営の「オート進行」のオン・オフ。端末ごとの設定(共有しない)。
type AutoProgressState = {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
};

export const useAutoProgressStore = create<AutoProgressState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
    }),
    { name: "live-timetable-auto-progress" },
  ),
);
