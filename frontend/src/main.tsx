import "./bootMode";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ThemeProvider } from "./theme";
import { SkinProvider } from "./state/skin";
import { PipelineModeProvider } from "./state/pipelineMode";
import { HuntProvider } from "./state/hunt";
import { AchievementsProvider } from "./state/achievements";
import { LayoutPrefsProvider } from "./state/layoutPrefs";
import { StatsDrawerProvider } from "./state/statsDrawer";
import { PetFormProvider } from "./state/petForm";
import { SunProvider } from "./state/sun";
// @ts-ignore: CSS is handled by the bundler at runtime.
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider>
      <SkinProvider>
        <HuntProvider>
        <AchievementsProvider>
          <PipelineModeProvider>
            <LayoutPrefsProvider>
              <StatsDrawerProvider>
                <PetFormProvider>
                  <SunProvider>
                    <App />
                  </SunProvider>
                </PetFormProvider>
              </StatsDrawerProvider>
            </LayoutPrefsProvider>
          </PipelineModeProvider>
        </AchievementsProvider>
      </HuntProvider>
      </SkinProvider>
    </ThemeProvider>
  </React.StrictMode>
);
