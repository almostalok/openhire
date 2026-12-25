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

