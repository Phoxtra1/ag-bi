import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerAppServiceWorker } from "./lib/serviceWorkerRegistration";

if (typeof window !== "undefined") {
  window.addEventListener("load", () => {
    void registerAppServiceWorker();
  });
}

createRoot(document.getElementById("root")!).render(<App />);
