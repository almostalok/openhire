import { z } from "zod";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { Me, paths, skillSets, preferencesFor, best } from "../shared/catalog";
import {
  privateLine,
  extractSkills,
  resumeDraft,
  activities,
  interview,
  practiceReview,
} from "../shared/portfolio";
import { query } from "./db";

export function aiReady() {
  return !!process.env.GEMINI_API_KEY && process.env.OH_AI !== "off";
}
const limits = new Map<string, number[]>();
