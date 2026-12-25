import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

export function OrbitArt({ compact = false }: { compact?: boolean }) {
  const holder = useRef<HTMLDivElement>(null);
  const [paused, pause] = useState(false);
  useEffect(() => {
    const host = holder.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let off = false,
      release: (() => void) | undefined,
      visible = false,
      loading = false;
    const show = () => {
      if (
        off ||
        loading ||
        !visible ||
        reduce.matches ||
        paused ||
        document.hidden
      )
        return;
      loading = true;
      import("./sculpture")
        .then(({ mount }) => {
          if (!off && visible && !paused && !document.hidden && !reduce.matches)
            release = mount(host, compact);
        })
        .catch(() => {})
        .finally(() => {
          loading = false;
        });
    };
    function update() {
      if (!visible || reduce.matches || document.hidden) {
        release?.();
        release = undefined;
      } else if (!release) show();
    }
    const obs = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    obs.observe(host);
    document.addEventListener("visibilitychange", update);
    reduce.addEventListener("change", update);
    return () => {
      off = true;
      obs.disconnect();
      release?.();
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener("change", update);
    };
  }, [paused, compact]);
  return (
    <div className={compact ? "artBox miniArt" : "artBox"}>
      <div className="orbitStage" ref={holder} aria-hidden="true">
        <div className="loopStill">
          <i />
          <i />
          <b />
          <b />
          <b />
        </div>
      </div>
      {!compact && (
        <button
          className="pauseScene"
          aria-label={paused ? "Play animation" : "Pause animation"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </div>
  );
}
