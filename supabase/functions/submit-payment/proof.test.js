import assert from "node:assert/strict";
import test from "node:test";
import { decodePaymentProof, maxProofBytes, ProofValidationError } from "./proof.js";

test("accepts supported file signatures and derives the stored content type", () => {
  const samples = [
    { bytes: [0xff, 0xd8, 0xff, 0x00], contentType: "image/jpeg", extension: "jpg" },
    { bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], contentType: "image/png", extension: "png" },
    { bytes: [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")], contentType: "image/webp", extension: "webp" },
    { bytes: [...Buffer.from("%PDF-1.7")], contentType: "application/pdf", extension: "pdf" },
  ];

  for (const sample of samples) {
    const result = decodePaymentProof(Buffer.from(sample.bytes).toString("base64"));
    assert.equal(result.contentType, sample.contentType);
    assert.equal(result.extension, sample.extension);
  }
});

test("rejects malformed, unsupported, and oversized proof content", () => {
  assert.throws(() => decodePaymentProof("not base64!"), ProofValidationError);
  assert.throws(() => decodePaymentProof(Buffer.from("not an image").toString("base64")), ProofValidationError);
  assert.throws(
    () => decodePaymentProof(Buffer.alloc(maxProofBytes + 1).toString("base64")),
    ProofValidationError,
  );
});
