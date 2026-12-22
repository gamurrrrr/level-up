import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles } from "lucide-react";
import { db } from "@/database/db";
import type { Insight } from "@/types/schema";
import { useDoneSessions, useSettings, useToday } from "@/hooks/data";
import { Btn, Card, CardHead, LinkBtn, Note, PageHead, Segments } from "@/components/ui";
import { CoachBox, InsightCard } from "./CoachBox";
import { answerInsight } from "./store";
import { aiStatus, askAi } from "@/services/ai/client";
import { addDays, niceDay, toDay, midDay } from "@/utils/dates";
import { realWorkouts } from "../gamification/logic";
import { exerciseHistory, sessionSets, sessionVolume } from "../workouts/logic";
import { fromKg } from "@/utils/misc";

type Tab = "new" | "accepted" | "later" | "dismissed";
export function CoachPage() {
  const { coach } = useSettings();
  const [tab, setTab] = useState<Tab>("new");
  const all = useLiveQuery(() => db.insights.toArray(), []);
  const sessions = useDoneSessions();
  if (!all || !sessions) return null;
  const list = all.filter((i) => i.status === tab).sort((a, b) => (tab === "new" ? b.priority - a.priority : b.createdAt - a.createdAt));
  const count = realWorkouts(sessions).length;
  return (
    <div className="space-y-4">
      <PageHead title="Coach Pip" back />
      {!coach.enabled && <Note>The coach is switched off. <LinkBtn to="/settings" look="ghost" className="min-h-8 p-0">Open Settings</LinkBtn></Note>}
      <Segments label="Tips" value={tab} onChange={setTab} options={[{ id: "new", name: "New" }, { id: "accepted", name: "Accepted" }, { id: "later", name: "Later" }, { id: "dismissed", name: "Dismissed" }]} />
      {list.map((i) => <div key={i.id}><InsightCard insight={i} /><div className="mt-1 flex items-center justify-between pl-[72px] text-xs text-dim"><span>{niceDay(toDay(i.createdAt))}{i.laterUntil && i.status === "later" ? `, back ${midDay(i.laterUntil)}` : ""}</span>{i.status !== "new" && <Btn look="ghost" className="text-sm" onClick={() => void answerInsight(i.id, "new")}>Bring back</Btn>}</div></div>)}
      {!list.length && (tab === "new"
        ? count < 2
          ? <CoachBox mood="wink" title="I'm still getting to know you" message={count ? "One workout logged, nice! I need to see an exercise a few times before I can spot a trend." : "Log your first workouts and I'll start noticing things. I never guess about training I haven't seen."} actions={<LinkBtn to="/workouts" className="min-h-11 text-sm">Go to workouts</LinkBtn>} />
          : <CoachBox message="Nothing new to point out right now. Keep doing your thing!" />
        : <p className="py-6 text-center text-dim">Nothing here.</p>)}
      <AskAi />
      <Card>
        <CardHead icon="book" title="How I work" />
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-dim">
          <li>"Noticed" is something I saw in your log. "Idea" is only a suggestion.</li>
          <li>I look at reps and weights over several weeks. One bad day never counts as a plateau.</li>
          <li>I never change your weights, sets or program. You always decide.</li>
          <li>If something hurts, stop that exercise. I can't judge injuries, but a doctor or physio can.</li>
        </ul>
      </Card>
    </div>
  );
}
/** Optional: asks an AI to put the last 4 weeks into words. Only a small table of numbers is sent. */
function AskAi() {
  const status = useLiveQuery(aiStatus, []);
  const { unit } = useSettings();
  const today = useToday();
  const [state, setState] = useState<{ busy?: boolean; text?: string; error?: string }>({});
  if (!status?.via) return null;
  const ask = async () => {
    setState({ busy: true });
    try {
      const from = addDays(today, -28);
      const all = realWorkouts(await db.sessions.toArray());
      const recent = all.filter((s) => s.date >= from);
      if (!recent.length) return setState({ error: "Log a workout first, then I have something to explain." });
      const tips: Insight[] = await db.insights.where("status").equals("new").toArray();
      const ids = [...new Set(recent.flatMap((s) => s.exercises.map((e) => e.exerciseId)))].slice(0, 12);
      const data = {
        unit, workouts: recent.map((s) => ({ date: s.date, name: s.name, sets: sessionSets(s), volume: Math.round(fromKg(sessionVolume(s), unit)) })),
        exercises: ids.map((id) => ({ name: recent.flatMap((s) => s.exercises).find((e) => e.exerciseId === id)!.name, history: exerciseHistory(recent, id).slice(-6).map((h) => ({ date: h.date, topWeight: fromKg(h.topWeight, unit), mostReps: h.topReps, sets: h.sets.length })) })),
        ruleBasedTips: tips.map((t) => ({ title: t.title, message: t.message })),
      };
      setState({ text: (await askAi("coach", data)).text });
    } catch (e) { setState({ error: (e as Error).message }); }
  };
  return (
    <Card>
      <CardHead icon="sparkle" title="Explain my last 4 weeks" />
      {state.text ? <><p>{state.text}</p><p className="mt-2 text-xs text-dim">Written by AI from your logged numbers. It can make mistakes.</p></> : <p className="text-sm text-dim">Sends the dates, sets, weights and reps of your last 4 weeks of workouts to {status.via === "claude" ? "Claude" : "your AI server"}. No name, food or photos.</p>}
      {state.error && <p role="alert" className="mt-2 text-sm text-peach">{state.error}</p>}
      <Btn look="soft" className="mt-3 w-full" disabled={state.busy} onClick={() => void ask()}><Sparkles size={18} /> {state.busy ? "Thinking..." : state.text ? "Ask again" : "Ask the AI"}</Btn>
    </Card>
  );
}
