import { createRoot } from "react-dom/client";
import "./styles/index.css";
import { openDatabase } from "@/database/db";
import { App, Broken } from "./app/App";

const root = createRoot(document.getElementById("root")!);
// The saved data must be ready before anything is drawn.
openDatabase().then(() => root.render(<App />), (e: unknown) => root.render(<Broken error={e} />));
