import { useNavigate, useParams } from "react-router-dom";
import { PageHead, Segments } from "@/components/ui";
import { BodyPhotos } from "../progress/BodyPhotos";
import { Skincare } from "./Skincare";
import { Habits } from "./Habits";
import { Beauty } from "./Beauty";
import { OldSkinPhotos } from "./OldSkinPhotos";

type Tab = "skincare" | "habits" | "beauty" | "photos";
export function SelfCarePage() {
  const tab = (useParams().tab ?? "skincare") as Tab;
  const nav = useNavigate();
  return (
    <div className="space-y-4">
      <PageHead title="Self-care" />
      <Segments label="Self-care sections" value={tab} onChange={(t) => nav(t === "skincare" ? "/selfcare" : `/selfcare/${t}`, { replace: true })} options={[{ id: "skincare", name: "Skincare" }, { id: "habits", name: "Habits" }, { id: "beauty", name: "Beauty" }, { id: "photos", name: "Photos" }]} />
      {tab === "habits" ? <Habits /> : tab === "beauty" ? <Beauty /> : tab === "photos" ? <><BodyPhotos /><OldSkinPhotos /></> : <Skincare />}
    </div>
  );
}
