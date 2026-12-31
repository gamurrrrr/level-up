import { useState, type ReactNode } from "react";
import { Play } from "lucide-react";
import { playerFor } from "@/features/recipes/read";
import { cx, safeUrl } from "@/utils/misc";
import { Btn } from "./ui";

/**
 * The official YouTube or Instagram player, shown inside the app.
 * It only loads after a tap, because loading it tells that site you're here.
 * YouTube starts muted, because a video with sound makes the iPhone stop your music.
 * The link out always stays, because some creators don't let their videos play in other apps.
 */
export function VideoBox({ url, credit }: { url: string | undefined; credit?: ReactNode }) {
  const [on, setOn] = useState(false);
  const p = playerFor(url), other = safeUrl(url);
  if (!p) return other ? <a className="btn btn-soft w-full" href={other} target="_blank" rel="noopener noreferrer"><Play size={18} /> Open the video</a> : null;
  const tube = p.site === "YouTube";
  return (
    <div className="space-y-2">
      {on ? <iframe title={`${p.site} video`} src={tube ? `${p.src}&autoplay=1&mute=1` : p.src} className={cx("w-full rounded-xl border-2 border-line", tube ? "aspect-video min-h-52 bg-black" : "h-[640px] bg-white")} sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        : <Btn look="soft" className="w-full" onClick={() => setOn(true)}><Play size={18} /> Play the video here</Btn>}
      {credit}
      <p className="text-sm text-dim">{on ? `${tube ? "Starts silent so your music keeps playing. Turning its sound on will pause your music. " : ""}Not playing? You may be offline, or its creator only allows it on ${p.site} itself. ` : `Loads from ${p.site}, which can see that you watched. `}<a className="underline" href={p.watch} target="_blank" rel="noopener noreferrer">{tube ? "Watch on YouTube" : `Open in ${p.site}`}</a></p>
    </div>
  );
}
