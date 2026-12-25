import {
  createContext,
  useContext,
  useRef,
  useEffect,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  X,
  Layers,
  Hexagon,
  Sprout,
  Triangle,
  Aperture,
  Sun,
  Origami,
  Orbit,
} from "lucide-react";
import { Job, Model, empty, day } from "../shared/catalog";
export type Session = {
  data: Model;
  run: (a: string, b?: any) => Promise<boolean>;
  go: (s: string, focus?: string) => void;
  open: (j: Job | null) => void;
  busy: boolean;
};
export const Store = createContext<Session>({
  data: empty,
  run: async () => false,
  go: () => {},
  open: () => {},
  busy: false,
});
export const useApp = () => useContext(Store);
export function Wordmark() {
  const { data, go } = useApp();
  return (
    <button
      type="button"
      className="wordmark"
      aria-label="Open Hire home"
      onClick={() => go(data.me ? "work" : "home")}
    >
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M25 6A18 18 0 1 0 42 24"
          stroke="currentColor"
          strokeWidth="8"
          fill="none"
        />
        <path
          d="M19 29 42 6M26 6H42V22"
          stroke="var(--signal,#6440ff)"
          strokeWidth="7"
          fill="none"
        />
      </svg>
      <span>
        PEN<span>HIRE</span>
      </span>
    </button>
  );
}
export const Logo = Wordmark;
