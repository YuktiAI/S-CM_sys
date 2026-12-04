import { Card, CardContent } from "@/components/ui/card";
import { DAY_LABELS } from "@/lib/constants/timetable";
import type { TimeSlot } from "@/types/database";

// Map subject names to beautiful tailwind colors
const SUBJECT_COLORS: Record<string, string> = {
  "Mathematics": "bg-blue-100 text-blue-800 border-blue-200",
  "Science": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Physics": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Chemistry": "bg-cyan-100 text-cyan-800 border-cyan-200",
  "Biology": "bg-green-100 text-green-800 border-green-200",
  "Social Science": "bg-amber-100 text-amber-800 border-amber-200",
  "History": "bg-orange-100 text-orange-800 border-orange-200",
  "English": "bg-violet-100 text-violet-800 border-violet-200",
  "Hindi": "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
  "Computer Science": "bg-indigo-100 text-indigo-800 border-indigo-200",
  "Physical Education": "bg-rose-100 text-rose-800 border-rose-200",
  "Art": "bg-pink-100 text-pink-800 border-pink-200",
};

const DEFAULT_COLOR = "bg-slate-100 text-slate-800 border-slate-200";

export function ReadOnlyTimetableGrid({
  timeSlots,
  cells,
}: {
  timeSlots: TimeSlot[];
  cells: Record<string, string[]>;
}) {
  const periods = Array.from(new Set(timeSlots.map((s) => s.period_number))).sort((a, b) => a - b);
  const days = Array.from(new Set(timeSlots.map((s) => s.day_of_week))).sort((a, b) => a - b);

  function slotFor(day: number, period: number) {
    return timeSlots.find((s) => s.day_of_week === day && s.period_number === period);
  }

  if (timeSlots.length === 0) {
    return (
      <Card className="border-dashed bg-slate-50">
        <CardContent className="py-16 text-center text-slate-500">
          <p className="text-lg font-medium text-slate-700">No timetable configured</p>
          <p className="text-sm mt-1">The schedule for this section has not been published yet.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-slate-200/60 overflow-hidden bg-white">
      <CardContent className="overflow-x-auto p-0">
        <table className="w-full border-collapse text-sm min-w-[800px]">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200">
              <th className="w-28 p-4 text-left font-semibold text-slate-600">Time / Day</th>
              {days.map((d) => (
                <th key={d} className="p-4 text-center font-bold text-slate-700 border-l border-slate-100">
                  {DAY_LABELS[d]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {periods.map((period, idx) => {
              const representative = timeSlots.find((s) => s.period_number === period);
              const isLast = idx === periods.length - 1;
              
              return (
                <tr key={period} className={`group ${isLast ? '' : 'border-b border-slate-100'} hover:bg-slate-50/50 transition-colors`}>
                  <td className="p-4 align-middle bg-slate-50/30 border-r border-slate-100">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-700">{representative?.label}</span>
                      <span className="text-xs text-slate-500 font-medium">
                        {representative?.start_time?.slice(0, 5)} - {representative?.end_time?.slice(0, 5)}
                      </span>
                    </div>
                  </td>
                  {days.map((day) => {
                    const slot = slotFor(day, period);
                    const lines = slot ? cells[slot.id] : undefined;
                    
                    if (slot?.is_break) {
                      return (
                        <td key={day} className="p-2 align-middle border-l border-slate-100 bg-slate-50/50">
                          <div className="flex items-center justify-center h-full">
                            <span className="text-xs font-medium tracking-widest uppercase text-slate-400">Break</span>
                          </div>
                        </td>
                      );
                    }

                    if (!lines || !lines[0] || lines[0] === "—") {
                      return (
                        <td key={day} className="p-3 align-middle border-l border-slate-100">
                          <div className="h-full w-full rounded-lg border border-dashed border-slate-200 bg-slate-50/30 flex items-center justify-center py-4">
                            <span className="text-xs text-slate-300">—</span>
                          </div>
                        </td>
                      );
                    }

                    const subject = lines[0];
                    const teacherOrClass = lines[1];
                    const colorClass = SUBJECT_COLORS[subject] || DEFAULT_COLOR;

                    return (
                      <td key={day} className="p-2 align-middle border-l border-slate-100">
                        <div className={`h-full w-full rounded-xl p-3 border ${colorClass} flex flex-col justify-center shadow-sm transition-transform hover:-translate-y-0.5 duration-200`}>
                          <p className="font-bold text-[13px] leading-tight mb-1 truncate">{subject}</p>
                          {teacherOrClass && (
                            <p className="text-[11px] opacity-80 font-medium truncate">{teacherOrClass}</p>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
