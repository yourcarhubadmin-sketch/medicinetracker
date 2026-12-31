import { create } from "zustand";
import type { Medicine, MedicineInput, MedicineSchedule, MedicineStatus } from "@/types";
import { getRepositories } from "@/database/database";
import {
  deleteMedicine,
  getMedicineWithSchedules,
  saveMedicine,
  setMedicineStatus,
} from "@/services/medication.service";

interface MedicinesState {
  medicines: Medicine[];
  schedules: MedicineSchedule[];
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  save: (values: MedicineInput, existing?: Medicine | null) => Promise<Medicine>;
  changeStatus: (id: string, status: MedicineStatus) => Promise<void>;
  remove: (id: string) => Promise<void>;
  loadOne: (id: string) => Promise<{ medicine: Medicine; schedules: MedicineSchedule[] } | null>;
}

export const useMedicineStore = create<MedicinesState>((set, get) => ({
  medicines: [],
  schedules: [],
  loaded: false,
  error: null,

  async load() {
    try {
      const repos = await getRepositories();
      const [medicines, schedules] = await Promise.all([
        repos.medicines.getAll(),
        repos.schedules.getAll(),
      ]);
      medicines.sort((a, b) => a.name.localeCompare(b.name));
      set({ medicines, schedules, loaded: true, error: null });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Failed to load medicines." });
    }
  },

  async save(values, existing) {
    const repos = await getRepositories();
    const medicine = await saveMedicine(repos, values, existing);
    await get().load();
    return medicine;
  },

  async changeStatus(id, status) {
    const repos = await getRepositories();
    const medicine = get().medicines.find((m) => m.id === id);
    if (!medicine) return;
    await setMedicineStatus(repos, medicine, status);
    await get().load();
  },

  async remove(id) {
    const repos = await getRepositories();
    const medicine = get().medicines.find((m) => m.id === id);
    if (!medicine) return;
    await deleteMedicine(repos, medicine);
    await get().load();
  },

  async loadOne(id) {
    const repos = await getRepositories();
    return getMedicineWithSchedules(repos, id);
  },
}));

/** Schedules grouped by medicineId. */
export function schedulesByMedicine(
  schedules: MedicineSchedule[],
): Record<string, MedicineSchedule[]> {
  const map: Record<string, MedicineSchedule[]> = {};
  for (const schedule of schedules) {
    (map[schedule.medicineId] ??= []).push(schedule);
  }
  for (const list of Object.values(map)) {
    list.sort((a, b) => a.time.localeCompare(b.time));
  }
  return map;
}
