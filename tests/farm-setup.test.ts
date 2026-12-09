import assert from "node:assert/strict";
import test from "node:test";
import { validateFarmSetup } from "../src/lib/farm-setup";

const valid = { farmName: "Green Farm", location: "Rodriguez", crops: ["tomato", "chili"], boundary: [[14.74, 121.14], [14.741, 121.14], [14.741, 121.141]] };

test("accepts farm details and a valid boundary", () => {
  const result = validateFarmSetup(valid);
  assert.equal(result.data?.farmName, "Green Farm");
  assert.deepEqual(result.data?.boundary, valid.boundary);
});

test("requires a name, location and supported crop", () => {
  assert.ok(validateFarmSetup({ ...valid, farmName: "" }).error);
  assert.ok(validateFarmSetup({ ...valid, location: "" }).error);
  assert.ok(validateFarmSetup({ ...valid, crops: [] }).error);
  assert.ok(validateFarmSetup({ ...valid, crops: ["rice"] }).error);
});

test("rejects invalid, duplicated, and zero-area boundary points", () => {
  assert.ok(validateFarmSetup({ ...valid, boundary: [[0, 0], [1, 1]] }).error);
  assert.ok(validateFarmSetup({ ...valid, boundary: [[91, 0], [0, 0], [0, 1]] }).error);
  assert.ok(validateFarmSetup({ ...valid, boundary: [[0, 0], [1, 1], [0, 0]] }).error);
  assert.ok(validateFarmSetup({ ...valid, boundary: [[0, 0], [1, 1], [2, 2]] }).error);
});
