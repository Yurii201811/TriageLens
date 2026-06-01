import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyGitHubSignature({
  body,
  secret,
  signature
}: {
  body: string;
  secret: string;
  signature: string | null;
}) {
  if (!signature?.startsWith("sha256=")) {
    return false;
  }

  const expected = Buffer.from(
    `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`,
    "utf8"
  );
  const received = Buffer.from(signature, "utf8");

  if (expected.length !== received.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

export function isProduction() {
  return process.env.NODE_ENV === "production";
}
