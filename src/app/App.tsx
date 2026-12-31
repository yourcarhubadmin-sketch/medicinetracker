import { HashRouter } from "react-router-dom";
import { CloudGate } from "@/app/providers/CloudGate";
import { AppProvider } from "@/app/providers/AppProvider";
import { LockGate } from "@/app/providers/LockGate";
import { Router } from "@/app/router";
import { Navigation } from "@/components/Navigation";

export default function App() {
  return (
    <CloudGate>
      <AppProvider>
        <LockGate>
          <HashRouter>
            <div className="min-h-screen">
              <Navigation />
              {/* Top padding clears the app bar + Android status bar. */}
              <main className="mx-auto w-full max-w-3xl px-4 pb-12 pt-[calc(env(safe-area-inset-top)+4.5rem)]">
                <Router />
              </main>
            </div>
          </HashRouter>
        </LockGate>
      </AppProvider>
    </CloudGate>
  );
}
