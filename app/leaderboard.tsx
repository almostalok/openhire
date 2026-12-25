import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { skillSets, standard, standing } from "../shared/catalog";

export function MiniBoard() {
  return (
    <div className="miniBoard">
      <b>Leaderboard</b>
      {[86, 85, 82].map((score, i) => (
        <div key={score}>
          <span>#{i + 3}</span>
          {i === 1 ? "You" : "••••••"}
          <strong>{score}</strong>
        </div>
      ))}
    </div>
  );
}

export function LeaderboardPreview({
  visit,
  signedIn,
}: {
  visit: (screen: string) => void;
  signedIn: boolean;
}) {
  const [career, setCareer] = useState(false);
  const [index, select] = useState(-1);
  const skills = skillSets[0],
    scores = [90, 80, 84];
  const overall = Math.round(
    scores.reduce((sum, v, i) => sum + (v * standard[i]) / 100, 0),
  );
  const title = career ? "Career leaderboard" : "Job leaderboard";
  return (
    <section className="rankLab" id="leaderboard">
      <div>
        <small>01 / TRANSPARENT HIRING</small>
        <h2>
          See where
          <br />
          you stand.
        </h2>
        <p>
          {career
            ? "Compare your standardized assessment with others on the same career path. Private practice and employer interviews stay out of this ranking."
            : "See how you compare with applicants for the same role. Overall ranks compare people with the same evidence coverage. Select a skill to see its rank."}
        </p>
        <button onClick={() => visit(career ? "passport" : "tracker")}>
          {signedIn
            ? career
              ? "My career rank"
              : "My job rankings"
            : "Create a free profile"}{" "}
          <ArrowUpRight />
        </button>
      </div>
      <article>
        <div className="rankTabs">
          {["Job leaderboard", "Career leaderboard"].map((name, i) => (
            <button
              key={name}
              aria-pressed={title === name}
              onClick={() => {
                setCareer(!!i);
                select(-1);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="rankPaper">
          <small>EXAMPLE / FRONTEND DEVELOPER</small>
          <h3 aria-live="polite">
            {career
              ? standing(21, 300)
              : standing(index < 0 ? 4 : [3, 11, 7][index], 64)}
          </h3>
          <p>
            {career
              ? "JavaScript assessment · 90/100"
              : index < 0
                ? "Weighted score · " + overall + "/100 · 100% coverage"
                : skills[index] + " · " + scores[index] + "/100"}
          </p>
          {career ? (
            <div className="careerPlot" aria-hidden="true">
              {Array.from({ length: 30 }, (_, i) => (
                <i key={i} style={{ height: 100 - i * 2.8 + "%" }} />
              ))}
            </div>
          ) : (
            <>
              <div className="metricLabels">
                <span>Skill</span>
                <span>Weight</span>
                <span>Score</span>
              </div>
              {skills.map((skill, i) => (
                <button
                  key={skill}
                  className="metricLine"
                  aria-pressed={index === i}
                  onClick={() => select(index === i ? -1 : i)}
                >
                  <span>{skill}</span>
                  <span>{standard[i]}%</span>
                  <b>{scores[i]}</b>
                </button>
              ))}
              <button className="formula" onClick={() => select(-1)}>
                {index < 0
                  ? "90 × 40% + 80 × 35% + 84 × 25% = 85"
                  : "← Back to overall rank"}
              </button>
            </>
          )}
        </div>
        <small>
          Ranks appear at 10 people and are provisional until 50. Employers make
          the decision and explain it.
        </small>
      </article>
    </section>
  );
}
