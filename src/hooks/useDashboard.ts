import { useMemo } from "react";
import { useMedicineStore } from "@/stores/medicines";
import { useIntakeStore } from "@/stores/intakes";
import { useSettingsStore } from "@/stores/settings";
import { useNow } from "@/hooks/useNow";
import {
  TIME_BUCKETS,
  bucketForTime,
  buildRangeSummaries,
  getDosesForDate,
  sortBuckets,
  summarizeDisplay,
  withDisplayStatus,
  type DisplayDose,
  type TimeBucket,
} from "@/services/schedule.service";
import { addDaysKey, toDateKey, timeToMinutes } from "@/utils/dates";

export interface BucketGroup {
  bucket: TimeBucket;
  doses: DisplayDose[];
}

export interface DashboardData {
  today: string;
  ready: boolean;
  doses: DisplayDose[];
  groups: BucketGroup[];
  summary: ReturnType<typeof summarizeDisplay>;
  week: ReturnType<typeof buildRangeSummaries>;
  unconfirmed: DisplayDose[];
  reviewDue: boolean;
}

export function useDashboard(): DashboardData {
  const now = useNow();
  const { medicines, schedules, loaded: medicinesLoaded } = useMedicineStore();
  const { records, loaded: intakesLoaded } = useIntakeStore();
  const { app, reviewDismissed } = useSettingsStore();

  const today = toDateKey(now);
  const ready = medicinesLoaded && intakesLoaded;

  const doses = useMemo(
    () => getDosesForDate({ medicines, schedules, records, date: today }),
    [medicines, schedules, records, today],
  );

  const displayDoses = useMemo(
    () => withDisplayStatus(doses, now, app.graceMinutes),
    [doses, now, app.graceMinutes],
  );

  const groups = useMemo(() => {
    const byBucket = new Map<TimeBucket["id"], DisplayDose[]>();
    for (const dose of displayDoses) {
      const id = bucketForTime(dose.time).id;
      const list = byBucket.get(id);
      if (list) list.push(dose);
      else byBucket.set(id, [dose]);
    }
    return sortBuckets(byBucket.keys()).map((id) => ({
      bucket: TIME_BUCKETS.find((b) => b.id === id) as TimeBucket,
      doses: byBucket.get(id) ?? [],
    }));
  }, [displayDoses]);

  const summary = useMemo(
    () => summarizeDisplay(displayDoses, 0),
    [displayDoses],
  );

  const week = useMemo(
    () =>
      buildRangeSummaries({
        startDate: addDaysKey(today, -6),
        days: 7,
        medicines,
        schedules,
        records,
      }),
    [today, medicines, schedules, records],
  );

  const unconfirmed = useMemo(
    () => displayDoses.filter((dose) => dose.displayStatus === "unconfirmed"),
    [displayDoses],
  );

  const reviewDue = useMemo(() => {
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return (
      nowMinutes >= timeToMinutes(app.reviewTime) &&
      unconfirmed.length > 0 &&
      !reviewDismissed[today]
    );
  }, [now, app.reviewTime, unconfirmed, reviewDismissed, today]);

  return {
    today,
    ready,
    doses: displayDoses,
    groups,
    summary,
    week,
    unconfirmed,
    reviewDue,
  };
}
