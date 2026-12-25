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
export function Mark({ j }: { j: Job }) {
  const Icon = [
    Triangle,
    Orbit,
    Sprout,
    Layers,
    Hexagon,
    Sun,
    Origami,
    Aperture,
  ][j.mark];
  return (
    <span
      className="mark"
      style={{
        background: [
          "#6c50fc",
          "#191922",
          "#159967",
          "#f56837",
          "#2463ed",
          "#ec9812",
          "#385945",
          "#d84574",
        ][j.mark],
      }}
    >
      {j.sample ? <Icon size="60%" strokeWidth={2.3} /> : j.company.charAt(0)}
    </span>
  );
}
export const leads = ["Ananya", "Karan", "Meera", "Arjun"];
export function Photo({ index }: { index: number }) {
  return <span aria-hidden className={"photo person" + (index % 4)} />;
}
export const date = (s: string | number) =>
  new Date(s).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
export function age(j: Job) {
  const n = Math.floor((Date.now() - Date.parse(j.posted)) / day);
  return n <= 0 ? "Today" : n === 1 ? "Yesterday" : n + " days ago";
}
export function Heading({ j }: { j: Job }) {
  return (
    <div className="row">
      <Mark j={j} />
      <div>
        <h3>{j.title}</h3>
        <small>
          {j.company} · {j.city} · {j.mode}
        </small>
      </div>
    </div>
  );
}
export function Arrows({ move }: { move: (n: number) => void }) {
  return (
    <div className="row">
      <button
        className="circle"
        aria-label="Previous role"
        onClick={() => move(-1)}
      >
        <ArrowLeft />
      </button>
      <button className="circle" aria-label="Next role" onClick={() => move(1)}>
        <ArrowRight />
      </button>
    </div>
  );
}
export function Sheet({
  close,
  children,
}: {
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="stack sheet">
        <button
          type="button"
          className="circle close"
          aria-label="Close"
          onClick={close}
        >
          <X />
        </button>
        {children}
        <div id="dialog-error" role="alert" />
      </div>
    </dialog>
  );
}
export function Input({
  title,
  ...props
}: { title: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      {title}
      <input required maxLength={100} {...props} />
    </label>
  );
}
export function Note({
  title,
  ...props
}: { title: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label>
      {title}
      <textarea required minLength={12} maxLength={800} {...props} />
    </label>
  );
}
export function Blank({ children }: { children: ReactNode }) {
  return <div className="panel center">{children}</div>;
}
