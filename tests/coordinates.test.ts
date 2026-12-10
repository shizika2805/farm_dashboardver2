import assert from "node:assert/strict";
import test from "node:test";
import { formatCoordinates } from "../src/lib/coordinates";

test("formats GPS coordinates with the correct compass directions", () => {
  assert.equal(formatCoordinates(14.168, 121.2438), "14.16800° N, 121.24380° E");
  assert.equal(formatCoordinates(-33.8688, -151.2093), "33.86880° S, 151.20930° W");
  assert.equal(formatCoordinates(0, 0), "0.00000° N, 0.00000° E");
});
