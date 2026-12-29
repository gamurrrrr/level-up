import { ChevronLeft, ChevronRight } from "lucide-react";
import { useToday } from "@/hooks/data";
import { addDays, niceDay } from "@/utils/dates";
import { IconBtn } from "./ui";
export function DayNav({ date, onChange, future }: { date: string; onChange: (d: string) => void; future?: boolean }) {
  const today = useToday();
  return <div className="flex items-center justify-between rounded-2xl border-2 border-line bg-card px-1"><IconBtn label="Day before" onClick={() => onChange(addDays(date, -1))}><ChevronLeft /></IconBtn><label className="relative min-h-11 flex-1 text-center leading-[44px] font-bold">{niceDay(date, today)}<input type="date" aria-label="Pick a day" className="absolute inset-0 h-full w-full opacity-0" {...(future ? {} : { max: today })} value={date} onChange={(e) => e.target.value && onChange(e.target.value)} /></label><IconBtn label="Day after" disabled={!future && date >= today} onClick={() => onChange(addDays(date, 1))}><ChevronRight /></IconBtn></div>;
}
