import { Job, skillSets, standard, day } from "../shared/catalog";
const data: [
  string,
  string,
  number,
  string,
  string,
  number,
  number,
  number,
  string,
  boolean?,
][] = [
  [
    "Prism",
    "Frontend Developer",
    0,
    "Bengaluru",
    "Hybrid",
    0,
    6,
    9,
    "Build accessible shopping experiences in React, work closely with product designers and ship improvements to the checkout flow.",
  ],
  [
    "Orbit",
    "Junior Data Analyst",
    1,
    "Gurugram",
    "On-site",
    1,
    5,
    8,
    "Help our operations team understand delivery trends. Write SQL queries, explore customer journeys and share a weekly dashboard.",
  ],
  [
    "Sprout",
    "Growth Marketing Intern",
    2,
    "India",
    "Remote",
    3,
    20,
    30,
    "Plan experiments for a new savings product, track campaign results and work with the growth lead to improve conversions.",
    true,
  ],
  [
    "Forma",
    "Business Analyst",
    3,
    "Mumbai",
    "Hybrid",
    2,
    5.5,
    8,
    "Translate feedback into product requirements. Map the onboarding flow and define clear acceptance criteria for a small product team.",
  ],
  [
    "Cobalt",
    "Sales Development Associate",
    4,
    "Pune",
    "On-site",
    4,
    4,
    6,
    "Research prospects, run discovery calls and keep the sales team aligned on what customers need.",
  ],
  [
    "Lumen",
    "Software Engineer Intern",
    5,
    "India",
    "Remote",
    0,
    25,
    40,
    "Pair with engineers on a developer tool. Improve components, test new workflows and investigate customer-reported bugs.",
    true,
  ],
  [
    "Canopy",
    "Marketing Associate",
    6,
    "Bengaluru",
    "Hybrid",
    3,
    4,
    7,
    "Write useful guides for founders, build organic traffic and measure which channels lead to repeat customers.",
  ],
  [
    "Sutra",
    "Analytics Intern",
    7,
    "Hyderabad",
    "On-site",
    1,
    15,
    25,
    "Work with product data to understand customer retention. Clean small datasets and present recurring issues to the team.",
    true,
  ],
];
export function seedJobs(): Job[] {
  return data.map(
    (
      [
        company,
        title,
        mark,
        city,
        mode,
        path,
        low,
        high,
        description,
        intern = false,
      ],
      i,
    ) => ({
      id: "sample-" + i,
      company,
      title,
      mark,
      city,
      mode,
      path,
      low,
      high,
      description,
      intern,
      skills: skillSets[path],
      weights: standard,
      experience: intern ? "Fresher" : "0–" + ((i % 2) + 1) + " yrs",
      bonus: intern ? 0 : 0.5,
      benefits: intern
        ? "Mentorship and certificate"
        : "Health insurance and learning allowance",
      bond: "None",
      posted: new Date(Date.now() - i * day).toISOString(),
      sample: true,
    }),
  );
}
import type { Query } from "./db";
export async function seedPeople(q: Query) {
  const now = new Date().toISOString();
  for (let i = 0; i <= 12; i++) {
    const id = "visitor" + i;
    const profile = {
      name: i ? "Sample applicant " + i : "Asha Shah",
      skills:
        i % 3 === 0
          ? "JavaScript, React, Figma"
          : i % 3 === 1
            ? "TypeScript, CSS, React"
            : "JavaScript, Next.js, SQL",
      pay: 7,
      years: i % 2,
      project: [
        "Built a responsive library catalogue with saved searches, keyboard shortcuts and a React reading list.",
        "Created an offline expenses tracker with weekly charts. Added tests for duplicate transactions.",
        "Built a college event calendar and improved keyboard navigation with focus management.",
      ][i % 3],
    };
    const fresh = await q(
      "insert into members(id,email,role,company,demo,profile) values ($1,$2,'candidate','',true,$3) on conflict do nothing returning id",
      [id, id + "@example.invalid", JSON.stringify(profile)],
    );
    const score = i ? 58 + i * 3 : 86;
    // Give the demo's reviewed internship a full comparison group, independent of Prism.
    if (i) {
      const reviewed = {
        alias: "Candidate " + (300 + i),
        profile: { ...profile, pay: undefined },
        status: "Shortlisted",
        created: now,
        responded: now,
        due: new Date(Date.now() + 7 * day).toISOString(),
        note: "Your project demonstrates component design. Walk through the tests for one edge case in the interview.",
        review: "",
        answer: "",
        match: "Not specified",
        scores: [score, 64 + ((i * 7) % 32), 58 + ((i * 11) % 38)],
      };
      await q(
        "insert into applications values ($1,$2,'sample-5',$3) on conflict do nothing",
        ["lumen-" + id, id, JSON.stringify(reviewed)],
      );
    }
    if (!fresh.length) continue;
    await q("insert into attempts values ($1,0,$2,$3)", [id, score, now]);
    const job = i ? "sample-0" : "sample-5";
    const data = {
      alias: "Candidate " + (200 + i),
      profile: { ...profile, pay: undefined },
      status: i ? "Submitted" : "Shortlisted",
      created: now,
      due: new Date(Date.now() + 7 * day).toISOString(),
      note: i
        ? ""
        : "Your reading list shows strong component design. We would love to see how you test keyboard focus across pages in the next round.",
      review: "",
      answer: "",
      match: i ? "Within budget" : "Not specified",
      scores: i ? [score, null, null] : [score, 92, 68],
      responded: i ? undefined : now,
    };
    await q("insert into applications values ($1,$2,$3,$4)", [
      id,
      id,
      job,
      JSON.stringify(data),
    ]);
  }
  // Only upgrade the original, untouched fictional record on existing demo installations.
  await q(`update applications set data=data || jsonb_build_object('scores','[86,92,68]'::jsonb,'responded',data->>'created')
    where id='visitor0' and member='visitor0' and job='sample-5' and data->>'status'='Shortlisted'
    and data->'scores'='[86,null,null]'::jsonb and data->>'review'='' and data->>'responded' is null
    and data->>'withdrawn' is null and data->>'changes' is null and data->>'note' like 'Your reading list shows strong component design.%'`);
}
