import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/database/db";
import { Bar, Big, Btn, Card, CardHead, LinkBtn, List, Row } from "@/components/ui";
import { Icon } from "@/pixel/Px";
import { addDays, niceDay, toDay } from "@/utils/dates";
import { cx, plural, uid } from "@/utils/misc";
import { BADGES, challengeProgress, CHALLENGES, dailyStreak, levelFor, THEMES, totalXp, weeklyStreak, XP, type GameData } from "../gamification/logic";

export function Badges({ d }: { d: GameData }) {
  const got = useLiveQuery(async () => new Map((await db.achievements.toArray()).map((a) => [a.id, a.unlockedAt])), []);
  const running = useLiveQuery(() => db.challenges.where("status").equals("active").toArray(), []);
  const [how, setHow] = useState(false);
  if (!got || !running) return null;
  const xp = totalXp(d), l = levelFor(xp), next = THEMES.find((t) => t.level > l.level);
  return (
    <>
      <Card>
        <div className="mb-3 flex items-center gap-3"><Icon name="star" size={44} /><div><h2 className="text-3xl">Level {l.level}</h2><p className="text-sm text-dim">{l.into} of {l.need} XP to level {l.level + 1}</p></div></div>
        <Bar label="XP to next level" value={l.into} max={l.need} blocks={22} color="var(--color-sun)" />
        <p className="mt-3 text-sm text-dim">{next ? `Level ${next.level} unlocks the ${next.name} colour theme.` : "You unlocked every colour theme!"}</p>
        <LinkBtn to="/settings" look="ghost" className="-ml-2.5 text-sm">Change theme</LinkBtn>
        <Btn look="ghost" className="text-sm" aria-expanded={how} onClick={() => setHow(!how)}>How XP works</Btn>
        {how && <ul className="list-disc space-y-1 pl-5 text-sm text-dim"><li>Workout: {XP.workout} XP</li><li>Personal record: {XP.record} XP, up to 3 per exercise</li><li>Mobility or pilates session: {XP.mobility} XP</li><li>Run from a Side Quest: {XP.workout} XP</li><li>Finished Side Quest: {XP.quest} XP bonus</li><li>Full skincare routine: {XP.routine} XP</li><li>Habit done: {XP.habit} XP, up to 5 a day</li><li>Food never gives or takes XP, and rest days cost nothing.</li></ul>}
      </Card>
      <Card><CardHead icon="flame" title="Streaks" /><div className="grid grid-cols-2 gap-3"><Big n={plural(dailyStreak(d), "day")} label="of tracking something" /><Big n={plural(weeklyStreak(d), "week")} label="with a workout or stretch" /></div></Card>
      <Card>
        <CardHead icon="trophy" title="Challenges" right={<span className="text-sm text-dim">Optional</span>} />
        <List>{CHALLENGES.map((c) => {
          const run = running.find((r) => r.kind === c.kind), have = run ? challengeProgress(run, d) : 0, over = !!run && d.today > run.endDate, won = !!run && have >= run.goal;
          const stop = () => void db.challenges.update(run!.id, { status: "ended" });
          return <div key={c.kind} className="py-2"><Row className="min-h-0 py-0" title={c.name} sub={run ? won ? "Done! Nice one." : over ? "Time's up. No harm done, try again whenever you like." : `Until ${niceDay(run.endDate)}` : c.about} right={run ? <Btn look="ghost" className="text-sm" onClick={stop}>{won || over ? "Clear" : "Stop"}</Btn> : <Btn look="soft" className="min-h-11 text-sm" onClick={() => void db.challenges.add({ id: uid(), kind: c.kind, startDate: d.today, endDate: addDays(d.today, c.days - 1), goal: c.goal, status: "active" })}>Start</Btn>} />{run && <div className="mt-2 flex items-center gap-3"><div className="flex-1"><Bar label={c.name} value={have} max={run.goal} blocks={run.goal} color="var(--pop)" /></div><span className="text-sm">{Math.min(have, run.goal)}/{run.goal}</span></div>}</div>;
        })}</List>
      </Card>
      <Card>
        <CardHead icon="medal" title="Badges" right={<span className="chip">{got.size}/{BADGES.length}</span>} />
        <div className="grid grid-cols-2 gap-2.5">{BADGES.map((b) => { const at = got.get(b.id), [have, need] = b.progress(d); return <div key={b.id} className={cx("flex flex-col items-center rounded-xl border-2 p-3 text-center", at ? "border-sun/70 bg-raised" : "border-line")}><Icon name={b.icon} size={40} className={at ? "" : "opacity-40 grayscale"} /><p className="mt-2 font-pixel">{b.name}</p><p className="text-xs text-dim">{b.how}</p><p className="mt-1 text-xs font-bold text-main">{at ? niceDay(toDay(at)) : need > 1 ? `${Math.min(have, need)} of ${need}` : ""}</p></div>; })}</div>
      </Card>
    </>
  );
}
