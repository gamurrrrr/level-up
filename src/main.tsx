import { createRoot } from "react-dom/client";
import "./styles/index.css";
import { openDatabase } from "@/database/db";
import { addStarterMeals } from "@/features/nutrition/starterMeals";
import { App, Broken } from "./app/App";

const root = createRoot(document.getElementById("root")!);
// The saved data must be ready before anything is drawn.
openDatabase().then(async () => { await addStarterMeals().catch(() => {}); root.render(<App />); }, (e: unknown) => root.render(<Broken error={e} />));
