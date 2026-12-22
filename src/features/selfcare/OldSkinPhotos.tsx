/** Skincare photos were taken out of the app. Any that were already saved stay here until you save or delete them yourself. */
import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Trash2 } from "lucide-react";
import { db } from "@/database/db";
import { saveFiles } from "@/database/backup";
import { useToday } from "@/hooks/data";
import { BlobImg, Btn, Card, CardHead, Confirm } from "@/components/ui";
import { yearDay } from "@/utils/dates";
import { plural } from "@/utils/misc";
import { toast } from "@/store/ui";

export function OldSkinPhotos() {
  const today = useToday();
  const photos = useLiveQuery(() => db.photos.where("kind").equals("skin").sortBy("date"), []);
  const [asking, setAsking] = useState(false);
  if (!photos?.length) return null;
  const n = plural(photos.length, "photo");
  const save = async () => { try { if (await saveFiles(photos.map((p, i) => new File([p.blob], `skin-${p.date}-${i + 1}.jpg`, { type: p.blob.type || "image/jpeg" })))) toast("Done. Check they're there before you delete them here."); } catch { toast("The photos could not be saved"); } };
  return (
    <Card>
      <CardHead title="Your old skincare photos" />
      <p className="mb-3 text-sm text-dim">You can't add new ones any more, but nothing was deleted. Keep them here, save them to your phone, or delete them.</p>
      <div className="grid grid-cols-3 gap-2">{photos.map((p) => <div key={p.id}><BlobImg blob={p.blob} alt={`Skincare photo from ${yearDay(p.date, today)}`} className="aspect-[3/4] w-full rounded-lg border-2 border-line object-cover" /><span className="text-xs text-dim">{yearDay(p.date, today)}</span>{p.note && <span className="block text-xs break-words">{p.note}</span>}</div>)}</div>
      <div className="mt-3 grid gap-2"><Btn look="soft" onClick={() => void save()}><Download size={18} /> Save {n} to my phone</Btn><Btn look="danger" onClick={() => setAsking(true)}><Trash2 size={18} /> Delete {n}</Btn></div>
      <Confirm open={asking} danger title={`Delete ${n}?`} text="They will be gone from this app." yes="Delete" onClose={() => setAsking(false)} onYes={() => { setAsking(false); void db.photos.bulkDelete(photos.map((p) => p.id)); toast("Skincare photos deleted", () => void db.photos.bulkPut(photos)); }} />
    </Card>
  );
}
