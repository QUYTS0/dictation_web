/**
 * Migration 051's repair and its read-only dry run must plan exactly the same moves
 * (.claude/saved-items-script-version-plan.md §3): the owner checks the dry run's counts before applying 051.
 * Both files carry the block between "-- repair:begin" and "-- repair:end"; this keeps the two copies identical.
 * (The plan itself is tested on real PostgreSQL in integration/saved-items-script-version.integration.test.ts.)
 */
import fs from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const block = (sql: string) => {
  const start = sql.indexOf("-- repair:begin");
  const end = sql.indexOf("-- repair:end");
  expect(start).toBeGreaterThanOrEqual(0);
  expect(end).toBeGreaterThan(start);
  return sql.slice(start, end);
};

describe("051 repair: the migration and the dry run share one plan", () => {
  const migration = read("supabase/migrations/051_saved_items_script_version.sql");
  const dryRun = read("supabase/checks/051_repair_dry_run.sql");

  it("the repair block is the same, word for word", () => {
    expect(block(dryRun)).toBe(block(migration));
  });

  it("the dry run only reads: no write statement outside comments", () => {
    const code = dryRun.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/\b(insert|update|delete|alter|drop|create|truncate|grant|revoke)\b/i);
  });

  it("the migration moves only planned rows that still have no version", () => {
    expect(migration).toMatch(/where p\.id = v\.id and p\.outcome = 'move' and v\.transcript_id is null;/);
  });
});
