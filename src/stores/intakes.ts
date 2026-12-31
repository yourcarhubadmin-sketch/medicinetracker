import { create } from "zustand";
import type { DoseOccurrence, IntakeRecord, IntakeStatus, Medicine } from "@/types";
import type { TakenOptions } from "@/services/intake.service";
import { getRepositories } from "@/database/database";
import {
  clearRecord as clearRecordService,
  confirmMissed,
  correctDose as correctDoseService,
  recordSosDose,
  recordSkipped,
  recordTaken,
  updateRecordStatus,
} from "@/services/intake.service";
import { cancelReminder } from "@/services/notification.service";

interface IntakesState {
  /** Cached records covering [rangeFrom..rangeTo]. */
  records: IntakeRecord[];
  rangeFrom: string | null;
  rangeTo: string | null;
  loaded: boolean;
  error: string | null;
  loadRange: (from: string, to: string) => Promise<void>;
  markTaken: (dose: DoseOccurrence, opts?: TakenOptions) => Promise<void>;
  markSkipped: (dose: DoseOccurrence, notes?: string) => Promise<void>;
  markMissed: (dose: DoseOccurrence) => Promise<void>;
  recordSos: (medicine: Medicine, notes?: string) => Promise<void>;
  correctRecord: (record: IntakeRecord, status: IntakeStatus, note?: string) => Promise<void>;
  clearRecord: (record: IntakeRecord) => Promise<void>;
  correctDose: (
    dose: DoseOccurrence,
    status: IntakeStatus,
    note?: string,
    opts?: TakenOptions,
  ) => Promise<void>;
}

export const useIntakeStore = create<IntakesState>((set, get) => ({
  records: [],
  rangeFrom: null,
  rangeTo: null,
  loaded: false,
  error: null,

  async loadRange(from, to) {
    try {
      const repos = await getRepositories();
      const records = await repos.intakes.getByRange(from, to);
      set({ records, rangeFrom: from, rangeTo: to, loaded: true, error: null });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : "Failed to load records." });
    }
  },

  async markTaken(dose, opts) {
    const repos = await getRepositories();
    const record = await recordTaken(repos, dose, new Date(), opts);
    await cancelReminder(dose.occurrenceId); // §15 rule 4
    patchRecord(set, get, record);
  },

  async markSkipped(dose, notes) {
    const repos = await getRepositories();
    const record = await recordSkipped(repos, dose, new Date(), notes);
    patchRecord(set, get, record);
  },

  async markMissed(dose) {
    const repos = await getRepositories();
    const record = await confirmMissed(repos, dose);
    patchRecord(set, get, record);
  },

  async recordSos(medicine, notes) {
    const repos = await getRepositories();
    const record = await recordSosDose(repos, medicine, new Date(), notes);
    patchRecord(set, get, record);
  },

  async correctRecord(record, status, note) {
    const repos = await getRepositories();
    const updated = await updateRecordStatus(repos, record, status, new Date(), note);
    patchRecord(set, get, updated);
  },

  async clearRecord(record) {
    const repos = await getRepositories();
    await clearRecordService(repos, record);
    // Remove the record locally so derived summaries update immediately.
    set({ records: get().records.filter((r) => r.id !== record.id) });
  },

  async correctDose(dose, status, note, opts) {
    const repos = await getRepositories();
    const record = await correctDoseService(repos, dose, status, new Date(), note, opts);
    patchRecord(set, get, record);
  },
}));

function patchRecord(
  set: (partial: Partial<IntakesState>) => void,
  get: () => IntakesState,
  record: IntakeRecord,
): void {
  const { records } = get();
  const index = records.findIndex((r) => r.id === record.id);
  const next = [...records];
  if (index >= 0) next[index] = record;
  else next.push(record);
  set({ records: next });
}
