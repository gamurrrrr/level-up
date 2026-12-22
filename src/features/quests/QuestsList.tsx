/** The Side Quests list: what you are doing now, and what you could try. */
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { Bar, Card, CardHead, LinkBtn, List, Row } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { midDay } from "@/utils/dates";
import { plural } from "@/utils/misc";
import { useQuests, type QuestState } from "./data";
import { totalWeeks } from "./logic";
import type { QuestDef } from "./plans";

export function QuestsList() {
  const q = useQuests();
  if (!q) return null;
  const busy = new Set(q.open.map((o) => o.def.id));
  const free = q.defs.filter((d) => !busy.has(d.id));
  return (
    <>
      {q.open.length > 0 ? <Card><CardHead icon="quest" title="Your quests" /><div className="space-y-2.5">{q.open.map((o) => <OpenQuest key={o.run.id} q={o} />)}</div></Card>
        : <p className="px-1 text-sm text-dim">Pick a goal and follow it for a few weeks, at your own pace. A quest never goes "late". You move on when you feel ready.</p>}
      <div className="space-y-3">{free.map((d) => <QuestTile key={d.id} def={d} />)}</div>
      <LinkBtn to="/quests/new" look="soft" className="w-full"><Plus size={18} /> Make my own quest</LinkBtn>
      {q.finished.length > 0 && <Card><CardHead icon="trophy" title="Finished" /><List>{q.finished.map(({ def, run }) => <Row key={run.id} to={`/quests/${def.id}`} left={<Icon name={def.icon} size={28} />} title={def.name} sub={`${run.reached ? "Goal reached" : "Finished"}${run.finishedOn ? ` ${midDay(run.finishedOn)}` : ""}`} />)}</List></Card>}
    </>
  );
}
export function OpenQuest({ q: { def, run, now } }: { q: QuestState }) {
  const weeks = totalWeeks(def);
  return (
    <Link to={`/quests/${def.id}`} className="block rounded-xl border-2 border-line bg-raised p-3">
      <span className="mb-2 flex items-center gap-3"><Icon name={def.icon} size={34} /><span className="min-w-0 flex-1"><span className="block font-bold">{def.name}</span><span className="block text-sm text-dim">{run.status === "paused" ? "Paused. Come back any time." : now.weekDone ? `Week ${run.week + 1} done!` : `Week ${run.week + 1} of ${weeks}. Next: ${now.next?.session.name ?? ""}`}</span></span></span>
      <Bar label={`${def.name} progress`} value={run.week + (now.weekDone ? 1 : 0)} max={weeks} blocks={weeks} color="var(--pop)" />
    </Link>
  );
}
function QuestTile({ def }: { def: QuestDef }) {
  return (
    <Link to={`/quests/${def.id}`} className="card flex items-center gap-4 p-4">
      <span className="flex size-16 flex-none items-center justify-center rounded-xl bg-[#171120]"><Icon name={def.icon} size={44} /></span>
      <span className="min-w-0 flex-1"><span className="block font-pixel text-xl text-main">{def.name}</span><span className="block text-sm">{def.goal}</span><span className="mt-1 block text-xs text-dim">{plural(totalWeeks(def), "week")}. {def.perWeek}</span></span>
    </Link>
  );
}
