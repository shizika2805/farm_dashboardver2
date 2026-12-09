import assert from "node:assert/strict";
import test from "node:test";
import { selectLoginMatch, validateRegistration } from "../src/lib/account-input";

test("registration requires a farmer name, valid email and matching passwords", () => {
  assert.equal(validateRegistration("Maria Cruz", "maria@example.com", "longpass123", "longpass123"), null);
  assert.ok(validateRegistration("", "maria@example.com", "longpass123", "longpass123"));
  assert.ok(validateRegistration("Maria Cruz", "invalid", "longpass123", "longpass123"));
  assert.ok(validateRegistration("Maria Cruz", "maria@example.com", "short", "short"));
  assert.ok(validateRegistration("Maria Cruz", "maria@example.com", "longpass123", "different"));
});

test("name login succeeds only when exactly one password matches", () => {
  const farmers = [{ id: 1, passwordHash: "first" }, { id: 2, passwordHash: "second" }];
  const verify = (password: string, hash: string) => password === hash;
  assert.equal(selectLoginMatch(farmers, "first", verify)?.id, 1);
  assert.equal(selectLoginMatch(farmers, "wrong", verify), undefined);
  assert.equal(selectLoginMatch([{ passwordHash: "same" }, { passwordHash: "same" }], "same", verify), undefined);
  assert.equal(selectLoginMatch(Array.from({ length: 21 }, () => ({ passwordHash: "same" })), "same", verify), undefined);
});
