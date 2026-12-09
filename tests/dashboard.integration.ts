// Run only against an explicitly disposable PostgreSQL database.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

async function main() {
  if (process.env.DASHBOARD_DISPOSABLE_DB !== "yes" || !process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to a disposable database and DASHBOARD_DISPOSABLE_DB=yes");
  const { pool } = await import("../src/data/db");
  const { loadDashboardSummary } = await import("../src/data/dashboard-summary");
  const a = randomUUID(), b = randomUUID(), capture = randomUUID();
  try {
    await pool.query("insert into farm_users(id, username, farm_name, full_name) values ($1,$2,'A','A'),($3,$4,'B','B')", [a, `test-${a}`, b, `test-${b}`]);
    await pool.query("insert into farms(id,user_id,name) values ($1,$1,'A'),($2,$2,'B')", [a,b]);
    await pool.query("insert into farm_captures(id,user_id,farm_id,type,data_url) values ($1,$2,$2,'capture','test')", [capture, a]);
    await pool.query(`insert into crop_scans(user_id,farm_id,capture_id,crop,status,count,confidence,source,captured_at) values
      ($1,$1,$3,'tomato','healthy',2,90,'test',now()), ($1,$1,$3,'tomato','disease',3,90,'test',now()),
      ($1,$1,null,'chili','wilting',7,90,'test',now()-interval '20 days'),
      ($1,$1,null,'chili','healthy',99,90,'test',now()-interval '100 days'),
      ($1,$1,null,'chili','healthy',99,90,'test',now()+interval '1 day'),
      ($2,$2,null,'tomato','disease',1000,90,'test',now())`, [a, b, capture]);
    const seven = await loadDashboardSummary(a, 7);
    assert.equal(seven.groups.reduce((sum, group) => sum + group.count, 0), 5);
    assert.equal(seven.recent.length, 2);
    assert.equal(new Set(seven.recent.map(scan => scan.id)).size, 2);
    assert.equal(seven.recent[0].captureId, capture);
    const thirty = await loadDashboardSummary(a, 30);
    assert.equal(thirty.groups.reduce((sum, group) => sum + group.count, 0), 12);
    const empty = await loadDashboardSummary(randomUUID(), 7);
    assert.equal(empty.groups.length, 0);
    await pool.query("insert into crop_scans(user_id,farm_id,crop,status,count,confidence,source,captured_at) select $1,$1,'tomato','healthy',1,90,'test',now() from generate_series(1,20001)", [a]);
    const uncapped = await loadDashboardSummary(a, 7);
    assert.equal(uncapped.groups.reduce((sum, group) => sum + group.count, 0), 20006);
    assert.equal(uncapped.recent.length, 5);
    console.log("Dashboard DB integration passed: account isolation, periods, linked scan counts, empty state, and >20,000 rows.");
  } finally {
    await pool.query("delete from farm_users where id = any($1::uuid[])", [[a, b]]);
    await pool.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
