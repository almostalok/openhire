import {
  Controller,
  Get,
  Post,
  Req,
  Res,
  Body,
  Param,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { scrypt, randomUUID, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { query, transact } from "./db";
import { coach, aiReady } from "./coach";
import { privateLine } from "../shared/portfolio";
import {
  admin,
  credentials as passportRecords,
  credentialsFor,
  workspace,
  checkCapacity,
  notify,
  check,
  closes,
  extensionActions,
  operate,
  publicFeed,
} from "./platform";
import {
  billingReady,
  confirmMail,
  billingEvent,
  checkout,
  documentAction,
  download,
} from "./services";
import { active } from "../shared/platform";
import { assistant, explainSelection } from "./recruiter";
import {
  compareScores,
  Me,
  Job,
  Entry,
  Model,
  empty,
  grade,
  best,
  validWeights,
  day,
  skillSets,
  paths,
  SkillResult,
  historyFor,
  openForIntake,
} from "../shared/catalog";

const derive = promisify(scrypt);
const str = z.string().trim().min(1).max(100),
  career = z
    .number()
    .int()
    .min(0)
    .max(paths.length - 1);
const credentials = z.object({
  email: z.string().trim().email().max(200).toLowerCase(),
  password: z.string().min(10).max(160),
});
const anonymous = z
  .string()
  .trim()
  .min(2)
  .max(600)
  .refine(
    (v) => !/@|https?:|www\.|\d[\d +-]{8,}\d/i.test(v),
    "Remove contact details and links.",
  );
const profile = z
  .object({
    name: str,
    skills: anonymous.max(200),
    project: anonymous.min(12),
    years: z.number().min(0).max(60),
    pay: z.number().min(0).max(500),
    preferences: z
      .object({
        path: career,
        mode: z.enum(["Any", "On-site", "Remote", "Hybrid"]),
        kind: z.enum(["Both", "Full-time", "Internship"]),
      })
      .optional(),
  })
  .refine(
    (p) => !privateLine(p.skills, p.name) && !privateLine(p.project, p.name),
    "Remove identifying details from your project and skills before saving.",
  );
const pay = z.number().positive().max(1000);
const listing = z
  .object({
    title: str,
    city: str,
    experience: str,
    mode: z.enum(["Remote", "Hybrid", "On-site"]),
    path: career,
    weights: z
      .array(z.number())
      .refine(
        validWeights,
        "Use 100% in total and stay within 10 points of each default.",
      ),
    description: z.string().trim().min(20).max(1500),
    low: pay,
    high: pay,
    bonus: z.number().min(0).max(1000),
    benefits: str,
    bond: str,
    intern: z.boolean(),
  })
  .refine((v) => v.high >= v.low, "Maximum pay must be at least the minimum.");
function read<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw new BadRequestException(r.error.issues[0].message);
  return r.data;
}
function deny(error: string): never {
  throw new ForbiddenException(error);
}
const token = (req: any) =>
  req.headers.cookie?.match(/(?:^|;\s*)oh=([\w-]+)/)?.[1] || "";
async function user(req: any): Promise<Me | null> {
  const [m] = await query(
    "select m.id,m.email,m.role,m.profile,m.trial,m.demo,m.company from members m join sessions s on m.id=s.member where s.id=$1 and s.expires>now()",
    [token(req)],
  );
  return m && (!m.demo || process.env.OH_DEMO !== "0") ? m : null;
}
const after = (d: number) => new Date(Date.now() + d * day).toISOString();
