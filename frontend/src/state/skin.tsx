/**
 * SKIN — reference-manager UI vs. the original arcade layer.
 *
 * "modern" is the default: clean toolbar, three-pane workspace, no
 * scanlines, no boot splash. The pixel pet is its own setting and can
 * be on in either skin. "classic" keeps the original retro extras
 * available behind a setting so demos can still show them.
 *
 * The choice is written to localStorage and mirrored onto
 * <html data-skin="…"> before paint by index.html, so the first frame
 * is already the right skin. The Pixelify Sans webfont is only loaded
 * when classic mode is actually enabled.
 */

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type Skin = "modern" | "classic";

const STORAGE_KEY = "paperrec_skin";
const DEFAULT_SKIN: Skin = "modern";

const PIXEL_FONT_HREF =
  "https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;500;600;700&display=swap";

function readStoredSkin(): Skin {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (stored === "modern" || stored === "classic") {
      return stored;
    }
  } catch {
    // localStorage unavailable — use the default.
  }

  return DEFAULT_SKIN;
}

/** Load the pixel display face only when the classic skin needs it. */
function ensurePixelFont() {
  if (document.getElementById("pixelify-font")) {
    return;
  }

  const preconnect = document.createElement("link");
  preconnect.rel = "preconnect";
  preconnect.href = "https://fonts.gstatic.com";
  preconnect.crossOrigin = "anonymous";
  preconnect.id = "pixelify-font-preconnect";

  const apiPreconnect = document.createElement("link");
  apiPreconnect.rel = "preconnect";
  apiPreconnect.href = "https://fonts.googleapis.com";
  apiPreconnect.id = "pixelify-font-api-preconnect";

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = PIXEL_FONT_HREF;
  link.id = "pixelify-font";

  document.head.append(apiPreconnect, preconnect, link);
}

interface SkinContextValue {
  skin: Skin;
  setSkin: (skin: Skin) => void;
  classic: boolean;
}

const SkinContext = createContext<SkinContextValue>({
  skin: DEFAULT_SKIN,
  setSkin: () => {},
  classic: false,
});

export function SkinProvider({ children }: { children: ReactNode }) {
  const [skin, setSkinState] = useState<Skin>(readStoredSkin);

  useLayoutEffect(() => {
    document.documentElement.dataset.ui = skin;

    if (skin === "classic") {
      ensurePixelFont();
    }
  }, [skin]);

  const setSkin = useCallback((next: Skin) => {
    setSkinState(next);

    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Persisting is best-effort; the in-memory choice still applies.
    }
  }, []);

  const value = useMemo<SkinContextValue>(
    () => ({ skin, setSkin, classic: skin === "classic" }),
    [skin, setSkin]
  );

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>;
}

export function useSkin(): SkinContextValue {
  return useContext(SkinContext);
}
