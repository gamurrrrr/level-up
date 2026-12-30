/** The frame around every screen: top bar, bottom tabs, messages, and which address shows which screen. */
import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { HashRouter, Link, MemoryRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Settings as Gear } from "lucide-react";
import { db, storageMode } from "@/database/db";
import { useActiveSession, useGameData, useNow, useSettings, useToday } from "@/hooks/data";
import { useUi } from "@/store/ui";
import { CoachSprite, Icon } from "@/pixel/Px";
import type { IconName } from "@/pixel/sprites";
import { Btn } from "@/components/ui";
import { PartyLayer } from "@/components/Party";
import { clock } from "@/utils/dates";
import { activeTime } from "@/features/workouts/logic";
import { cx } from "@/utils/misc";
import { PREVIEW } from "@/utils/preview";
import { refreshInsights } from "@/features/coach/store";
import { BADGES, levelFor, totalXp } from "@/features/gamification/logic";
import { HomePage } from "@/features/dashboard/HomePage";
import { WorkoutsPage } from "@/features/workouts/WorkoutsPage";
import { ProgramPage, TemplatePage } from "@/features/workouts/EditPages";
import { LivePage } from "@/features/workouts/LivePage";
import { SummaryPage } from "@/features/workouts/SummaryPage";
import { CoachPage } from "@/features/coach/CoachPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { NutritionPage } from "@/features/nutrition/NutritionPage";
import { AddFoodPage } from "@/features/nutrition/AddFoodPage";
import { MobilityPage } from "@/features/mobility/MobilityPage";
import { RoutinePage } from "@/features/mobility/RoutinePage";
import { PlayerPage } from "@/features/mobility/PlayerPage";
import { QuestPage } from "@/features/quests/QuestPage";
import { QuestPlayPage } from "@/features/quests/QuestPlayPage";
import { NewQuestPage } from "@/features/quests/NewQuestPage";
import { GoalPage } from "@/features/goals/GoalPage";
import { IdeasPage } from "@/features/meals/Ideas";
import { PeriodPage } from "@/features/recipes/Period";
import { RecipeEditPage, RecipeNewPage, RecipePage } from "@/features/recipes/Recipes";
import { ResetPage } from "@/features/reset/ResetPage";
import { SelfCarePage } from "@/features/selfcare/SelfCarePage";
import { UpdateBanner } from "./UpdateBanner";

// These bring big helper libraries (charts, camera), so they load only when needed.
const ExercisePage = lazy(() => import("@/features/workouts/ExercisePage").then((m) => ({ default: m.ExercisePage })));
const GarminPage = lazy(() => import("@/features/steps/GarminPage").then((m) => ({ default: m.GarminPage })));
const ProgressPage = lazy(() => import("@/features/progress/ProgressPage").then((m) => ({ default: m.ProgressPage })));
const ScanPage = lazy(() => import("@/features/nutrition/ScanPage").then((m) => ({ default: m.ScanPage })));

export function App() {
  const Router = PREVIEW ? MemoryRouter : HashRouter;
  return <Router><Catch><Shell /></Catch></Router>;
}
const TABS: [string, string, IconName][] = [["/", "Home", "home"], ["/workouts", "Workouts", "dumbbell"], ["/nutrition", "Nutrition", "apple"], ["/mobility", "Mobility", "stretch"], ["/selfcare", "Self-care", "bottle"], ["/progress", "Progress", "chart"]];

function Shell() {
  const { pathname } = useLocation();
  const { theme } = useSettings();
  const today = useToday();
  const full = pathname === "/session" || /^\/(mobility|quests\/[^/]+)\/play\//.test(pathname) || pathname === "/nutrition/scan";
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { void refreshInsights(); }, [today]);
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      {!full && <TopBar />}
      <main className={cx("px-4", full ? "pt-[calc(env(safe-area-inset-top)+8px)] pb-[calc(env(safe-area-inset-bottom)+24px)]" : "pt-3 pb-[calc(env(safe-area-inset-bottom)+150px)]")}>
        {(PREVIEW || storageMode === "memory") && !full && <p role="status" className="mb-4 rounded-xl border-2 border-[#7a5a35] bg-[#33261a] px-3 py-2 text-sm text-peach">{storageMode === "memory" ? "Just for trying out: this window cannot save. Anything you add disappears when you close it." : "Just for trying out: what you add here may not be kept, and does not move to the real app."}</p>}
        <Suspense fallback={<p className="py-20 text-center font-pixel text-dim">Loading...</p>}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/workouts" element={<WorkoutsPage />} />
            <Route path="/workouts/program/:id" element={<ProgramPage />} />
            <Route path="/workouts/template/:id" element={<TemplatePage />} />
            <Route path="/workouts/exercise/:id" element={<ExercisePage />} />
            <Route path="/workouts/summary/:id" element={<SummaryPage />} />
            <Route path="/workouts/:tab" element={<WorkoutsPage />} />
            <Route path="/session" element={<LivePage />} />
            <Route path="/nutrition" element={<NutritionPage />} />
            <Route path="/nutrition/add" element={<AddFoodPage />} />
            <Route path="/nutrition/scan" element={<ScanPage />} />
            <Route path="/nutrition/ideas" element={<IdeasPage />} />
            <Route path="/nutrition/period" element={<PeriodPage />} />
            <Route path="/recipes/new" element={<RecipeNewPage />} />
            <Route path="/recipes/:id" element={<RecipePage />} />
            <Route path="/recipes/:id/edit" element={<RecipeEditPage />} />
            <Route path="/nutrition/:tab" element={<NutritionPage />} />
            <Route path="/mobility" element={<MobilityPage />} />
            <Route path="/mobility/routine/:id" element={<RoutinePage />} />
            <Route path="/mobility/play/:id" element={<PlayerPage />} />
            <Route path="/quests" element={<Navigate to="/workouts/quests" replace />} />
            <Route path="/quests/new" element={<NewQuestPage />} />
            <Route path="/quests/:id" element={<QuestPage />} />
            <Route path="/quests/:id/play/:step" element={<QuestPlayPage />} />
            <Route path="/selfcare" element={<SelfCarePage />} />
            <Route path="/selfcare/:tab" element={<SelfCarePage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/progress/garmin" element={<GarminPage />} />
            <Route path="/progress/:tab" element={<ProgressPage />} />
            <Route path="/goal" element={<GoalPage />} />
            <Route path="/reset" element={<ResetPage />} />
            <Route path="/coach" element={<CoachPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!full && <Dock path={pathname} />}
      <Toasts below={!full} />
      {!full && <BadgeWatcher />}
      {!full && <PartyLayer />}
    </div>
  );
}

function TopBar() {
  const { gamification, coach } = useSettings();
  const news = useLiveQuery(() => db.insights.where("status").equals("new").count(), []);
  return (
    <div className="sticky top-0 z-20 flex items-center gap-1 border-b-2 border-line bg-bg px-4 pt-[env(safe-area-inset-top)]">
      <Link to="/" className="flex-1 py-2.5 font-pixel text-xl tracking-wide" aria-label="Level Up, home"><span className="text-main">LEVEL</span> <span className="text-pop">UP</span></Link>
      {gamification && <LevelChip />}
      {coach.enabled && <Link to="/coach" className="relative flex size-12 items-center justify-center" aria-label={news ? "Coach, new tips" : "Coach"}><CoachSprite size={34} still />{!!news && <span className="absolute top-1.5 right-1 size-3 rounded-sm border-2 border-bg bg-pop" />}</Link>}
      <Link to="/settings" className="flex size-12 items-center justify-center text-dim" aria-label="Settings"><Gear size={22} /></Link>
    </div>
  );
}
function LevelChip() {
  const d = useGameData();
  if (!d) return null;
  const l = levelFor(totalXp(d));
  return <Link to="/progress/badges" className="flex min-h-11 items-center gap-1.5 px-1" aria-label={`Level ${l.level}`}><Icon name="star" size={18} /><span className="font-pixel">Lv {l.level}</span></Link>;
}
function Dock({ path }: { path: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg">
      <ResumeBar />
      <UpdateBanner />
      <nav aria-label="Main" className="grid grid-cols-6 border-t-2 border-line bg-card px-1 pb-[env(safe-area-inset-bottom)]">
        {TABS.map(([to, name, icon]) => {
          const on = to === "/" ? path === "/" : path.startsWith(to) || (to === "/workouts" && path.startsWith("/quests"));
          return <NavLink key={to} to={to} className={cx("flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-bold", on ? "text-main" : "text-dim")}><span className={cx("transition-transform", on ? "-translate-y-0.5" : "opacity-60 grayscale-50")}><Icon name={icon} size={26} /></span>{name}</NavLink>;
        })}
      </nav>
    </div>
  );
}
function ResumeBar() {
  const s = useActiveSession();
  const now = useNow(!!s && !s.pausedAt);
  if (!s) return null;
  return <Link to="/session" className="mx-3 mb-2 flex min-h-12 items-center gap-3 rounded-xl border-2 border-main bg-raised px-3 shadow-lg"><Icon name="dumbbell" size={22} /><span className="min-w-0 flex-1 truncate font-bold">{s.name}</span><span className="tabular-nums text-dim">{s.pausedAt ? "Paused" : clock(activeTime(s, now) / 1000)}</span><span className="font-bold text-main">Resume</span></Link>;
}
/** Messages show at the top, so they never cover the buttons at the bottom of a pop-up. */
function Toasts({ below }: { below: boolean }) {
  const { toasts, dropToast } = useUi();
  return (
    <div aria-live="polite" className={cx("pointer-events-none fixed inset-x-0 z-70 flex flex-col items-center gap-2 px-4", below ? "top-[calc(env(safe-area-inset-top)+58px)]" : "top-[calc(env(safe-area-inset-top)+12px)]")}>
      {toasts.map((t) => <div key={t.id} className="rise pointer-events-auto flex min-h-12 max-w-sm items-center gap-2 rounded-xl border-2 border-main bg-raised px-4 font-bold shadow-xl"><span className="py-2">{t.text}</span>{t.undo && <button type="button" className="-mr-2 min-h-11 px-3 text-main underline" onClick={() => { t.undo!(); dropToast(t.id); }}>Undo</button>}</div>)}
    </div>
  );
}
/** Notices newly earned badges. Many at once (after restoring a backup) become one message. */
function BadgeWatcher() {
  const d = useGameData();
  const { gamification } = useSettings();
  useEffect(() => {
    if (!d || !gamification) return;
    void (async () => {
      const earned = BADGES.filter((b) => { const [have, need] = b.progress(d); return have >= need; });
      const fresh = await db.transaction("rw", db.achievements, async () => {
        const have = new Set((await db.achievements.toArray()).map((a) => a.id));
        const news = earned.filter((b) => !have.has(b.id));
        if (news.length) await db.achievements.bulkAdd(news.map((b) => ({ id: b.id, unlockedAt: Date.now() })));
        return news;
      });
      if (fresh.length === 1) useUi.getState().celebrate({ title: fresh[0].name, text: `New badge! ${fresh[0].how}.`, icon: fresh[0].icon });
      else if (fresh.length) useUi.getState().celebrate({ title: `${fresh.length} new badges!`, text: fresh.map((b) => b.name).join(", "), icon: "trophy" });
    })().catch(() => undefined);
  }, [d, gamification]);
  return null;
}

export function Broken({ error, onHome }: { error: unknown; onHome?: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <CoachSprite mood="care" size={110} />
      <h1 className="text-2xl">Oops, something broke</h1>
      <p className="text-dim">Your saved data has not been deleted. Try opening the app again.</p>
      <div className="flex gap-2"><Btn onClick={() => location.reload()}>Try again</Btn>{onHome && <Btn look="soft" onClick={onHome}>Go home</Btn>}</div>
      <details className="max-w-full text-left text-xs text-dim"><summary>Details</summary><pre className="mt-2 whitespace-pre-wrap break-words">{String(error)}</pre></details>
    </div>
  );
}
class CatchInner extends Component<{ children: ReactNode; onHome: () => void }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  render() { return this.state.error ? <Broken error={this.state.error} onHome={() => { this.props.onHome(); this.setState({ error: null }); }} /> : this.props.children; }
}
function Catch({ children }: { children: ReactNode }) { const nav = useNavigate(); return <CatchInner onHome={() => nav("/")}>{children}</CatchInner>; }
