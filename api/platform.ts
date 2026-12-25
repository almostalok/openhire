import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  compareScores,
  Me,
  day,
  Job,
  Entry,
  validUntil,
  grade,
  skillSets,
} from "../shared/catalog";
import {
  Credential,
  reusable,
  assessmentVersion,
  Workspace,
  active,
  draftDeadline,
  tiers,
  Listing,
} from "../shared/platform";
import { privateLine } from "../shared/portfolio";
import { Query, query } from "./db";
export const now = () => new Date().toISOString();
export function check(
  condition: unknown,
  reason = "Action unavailable.",
): asserts condition {
  if (!condition) throw new ForbiddenException(reason);
}
