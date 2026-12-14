export const maxProofBytes = 5 * 1024 * 1024;
const maxBase64Length = Math.ceil(maxProofBytes / 3) * 4;

export class ProofValidationError extends Error {}

export function decodePaymentProof(value) {
  if (typeof value !== "string" || value.length === 0
    || value.length > maxBase64Length || value.length % 4 !== 0) {
    throw new ProofValidationError("Bukti transfer tidak valid.");
  }
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  if ((value.length / 4) * 3 - padding > maxProofBytes) {
    throw new ProofValidationError("Ukuran bukti transfer maksimal 5 MB.");
  }
  for (let index = 0; index < value.length; index += 1) {
    const character = value.charCodeAt(index);
    const isBase64Character = (character >= 65 && character <= 90)
      || (character >= 97 && character <= 122)
      || (character >= 48 && character <= 57)
      || character === 43
      || character === 47;
    if (isBase64Character) continue;
    if (character !== 61 || index < value.length - padding) {
      throw new ProofValidationError("Bukti transfer tidak valid.");
    }
  }

  let binary;
  try {
    binary = atob(value);
  } catch {
    throw new ProofValidationError("Bukti transfer tidak valid.");
  }
  if (binary.length === 0 || binary.length > maxProofBytes) {
    throw new ProofValidationError("Ukuran bukti transfer maksimal 5 MB.");
  }

  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { bytes, contentType: "image/jpeg", extension: "jpg" };
  }
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) {
    return { bytes, contentType: "image/png", extension: "png" };
  }
  if (bytes.length >= 12
    && String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF"
    && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") {
    return { bytes, contentType: "image/webp", extension: "webp" };
  }
  if (String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-") {
    return { bytes, contentType: "application/pdf", extension: "pdf" };
  }
  throw new ProofValidationError("Bukti transfer harus berupa JPG, PNG, WebP, atau PDF.");
}
