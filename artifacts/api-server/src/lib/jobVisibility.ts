import { jobsTable } from "@workspace/db";
import { eq, isNull, or, type SQL } from "drizzle-orm";

/** Jobs from employer boards are shared. Jobs a user added are theirs alone. */
export function visibleJobs(userId: number): SQL {
  return or(isNull(jobsTable.ownerUserId), eq(jobsTable.ownerUserId, userId))!;
}
