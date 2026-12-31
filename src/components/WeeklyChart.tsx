import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WeekDaySummary } from "@/services/schedule.service";
import { formatDayOfMonth } from "@/utils/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/** Compact weekly bar chart (§4.3): green = taken %, red = missed %. */
export function WeeklyChart({ days }: { days: WeekDaySummary[] }) {
  const data = days.map(({ date, summary, hasSchedule }) => ({
    date,
    label: formatDayOfMonth(date),
    taken: hasSchedule && summary.scheduled > 0
      ? Math.round((summary.taken / summary.scheduled) * 100)
      : 0,
    missed: hasSchedule && summary.scheduled > 0
      ? Math.round((summary.missed / summary.scheduled) * 100)
      : 0,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Weekly consumption</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v: number) => `${v}%`}
                fontSize={12}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(value: number | string, name: string) => [`${value}%`, name]}
                labelFormatter={(label) => `Day ${label}`}
              />
              <Bar dataKey="taken" name="Taken" stackId="a" fill="hsl(142 72% 32%)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="missed" name="Missed" stackId="a" fill="hsl(0 72% 45%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
