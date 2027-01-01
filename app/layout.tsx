import "@fontsource-variable/inter/index.css";
import "./style.css";
import "./setup.css";
import "./career.css";
import "./talent.css";
import "./launch.css";
import "./studio.css";
import "./desks.css";
import "./clarity.css";
import "./rankings.css";
import "./external.css";
export const metadata = {
  title: "Open Hire • Early careers in India",
  description:
    "Compare private leaderboard rankings, published skill weights, pay and stage feedback for early-career jobs in India.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg?v=3" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
