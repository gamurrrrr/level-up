/**
 * The Sunday reminder. An app like this can't ring by itself while it's closed (that needs a server that sends messages),
 * so the reminder goes into your calendar, which can.
 */
import { Bell } from "lucide-react";
import { useToday } from "@/hooks/data";
import { addDays, weekday } from "@/utils/dates";

export function googleReminder(today: string): string {
  const sunday = addDays(today, 6 - weekday(today)).replace(/-/g, "");
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: "Weekly reset", details: "Open Level Up: check the pantry, plan meals and workouts, get the grocery list.", dates: `${sunday}T090000/${sunday}T092000`, recur: "RRULE:FREQ=WEEKLY;BYDAY=SU" })}`;
}
export function Reminder() {
  const today = useToday();
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 font-bold"><Bell size={18} aria-hidden /> Remind me every Sunday at 9 AM</p>
      <div className="grid grid-cols-2 gap-2"><a className="btn btn-soft" href="./sunday-reset.ics" target="_blank" rel="noopener">iPhone Calendar</a><a className="btn btn-soft" href={googleReminder(today)} target="_blank" rel="noopener noreferrer">Google Calendar</a></div>
      <p className="text-xs text-dim">This app can't send alerts while it's closed, so your calendar does it. You can change the time there.</p>
    </div>
  );
}
