/**
 * Deterministic dose-occurrence identifier (§8.6). The same medicine,
 * schedule, date and time always maps to the same id, so re-scheduling
 * notifications can never create duplicate intake records.
 */
export function occurrenceIdFor(
  medicineId: string,
  scheduleId: string,
  date: string,
  time: string,
): string {
  return `${medicineId}|${scheduleId}|${date}|${time}`;
}
