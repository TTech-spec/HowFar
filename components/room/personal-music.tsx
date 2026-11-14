"use client";
/**
 * "Just me" music: plays a Spotify or Apple Music link in a small player inside
 * the call. Only this person hears it. It is never sent into the call, because
 * Spotify's and Apple's rules don't allow that. Full songs need the listener to be
 * logged in (Spotify Premium / Apple Music) in this browser; otherwise previews.
 */
import * as React from "react";
import { Headphones, Link2, X } from "lucide-react";

type Embed = { service: "spotify" | "apple"; src: string; height: number };

const KEY = "howfar:personal-music";

/** Turns a Spotify or Apple Music share link into the address of its embedded player. */
export function toEmbed(input: string): Embed | null {
  const text = input.trim();
  const uri = text.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)$/);
  if (uri) return spotify(uri[1], uri[2]);
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.hostname === "open.spotify.com") {
    const m = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
    return m ? spotify(m[1], m[2]) : null;
  }
  if (url.hostname === "music.apple.com" || url.hostname === "embed.music.apple.com") {
    if (!/^\/[a-z]{2}\/(album|playlist|song|station|music-video|artist)\//.test(url.pathname)) return null;
    const single = url.pathname.includes("/song/") || url.searchParams.has("i");
    return { service: "apple", src: `https://embed.music.apple.com${url.pathname}${url.search}`, height: single ? 175 : 450 };
  }
  return null;
}

function spotify(type: string, id: string): Embed {
  const single = type === "track" || type === "episode";
  return { service: "spotify", src: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`, height: single ? 152 : 380 };
}

export function PersonalMusic() {
  const [link, setLink] = React.useState("");
  const [embed, setEmbed] = React.useState<Embed | null>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      const e = saved ? toEmbed(saved) : null;
      if (e) (setEmbed(e), setLink(saved!));
    } catch {}
  }, []);

  const load = (value: string) => {
    const e = toEmbed(value);
    if (!e) {
      setError("That doesn’t look like a Spotify or Apple Music link. In the app, tap Share, then Copy link, and paste it here.");
      return;
    }
    setError("");
    setEmbed(e);
    try {
      localStorage.setItem(KEY, value.trim());
    } catch {}
  };

  const clear = () => {
    setEmbed(null);
    setLink("");
    try {
      localStorage.removeItem(KEY);
    } catch {}
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2 rounded-2xl bg-muted p-3 text-xs">
        <Headphones className="mt-0.5 size-4 shrink-0" />
        <p>
          <span className="font-bold">Only you hear this.</span> It plays on your device and isn’t shared with the call. Log in to Spotify Premium or Apple Music in this browser for full songs. Otherwise you’ll hear 30-second previews.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          load(link);
        }}
        className="space-y-2"
      >
        <label htmlFor="personal-link" className="text-sm font-bold">
          Paste a Spotify or Apple Music link
        </label>
        <div className="flex items-center gap-2 rounded-full border bg-background px-3 focus-within:border-foreground">
          <Link2 className="size-4 shrink-0 text-muted-foreground" />
          <input
            id="personal-link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onPaste={(e) => {
              const v = e.clipboardData.getData("text");
              if (toEmbed(v)) (e.preventDefault(), setLink(v), load(v));
            }}
            placeholder="https://open.spotify.com/…"
            inputMode="url"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none md:text-sm"
          />
          {link && (
            <button type="button" aria-label="Clear link" onClick={clear} className="text-muted-foreground">
              <X className="size-4" />
            </button>
          )}
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <button type="submit" className="w-full rounded-full bg-foreground py-2.5 text-sm font-bold text-background">
          Open player
        </button>
      </form>

      {embed && (
        <iframe
          key={embed.src}
          title={embed.service === "spotify" ? "Spotify player, only you can hear it" : "Apple Music player, only you can hear it"}
          src={embed.src}
          height={embed.height}
          className="w-full rounded-xl border-0"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
          loading="lazy"
        />
      )}

      <p className="text-[11px] text-muted-foreground">
        Find a song in{" "}
        <a href="https://open.spotify.com/search" target="_blank" rel="noreferrer" className="underline">
          Spotify
        </a>{" "}
        or{" "}
        <a href="https://music.apple.com/search" target="_blank" rel="noreferrer" className="underline">
          Apple Music
        </a>
        , copy its link, and paste it above. Closing this panel stops the player.
      </p>
    </div>
  );
}
