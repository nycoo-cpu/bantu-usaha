import assert from "node:assert/strict";
import test from "node:test";
import { getActivationDestination } from "./activation.js";

test("routes an activated super admin to the admin dashboard", () => {
  assert.equal(
    getActivationDestination({ role: "super_admin", business_id: null }),
    "/admin",
  );
});

test("routes an activated owner with a business to the owner dashboard", () => {
  assert.equal(
    getActivationDestination({ role: "owner", business_id: "business-1" }),
    "/dashboard",
  );
});

test("rejects profiles without a valid dashboard role and association", () => {
  assert.equal(getActivationDestination(null), null);
  assert.equal(
    getActivationDestination({ role: "owner", business_id: null }),
    null,
  );
  assert.equal(
    getActivationDestination({ role: "super_admin", business_id: "business-1" }),
    null,
  );
});
