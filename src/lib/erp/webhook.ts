import crypto from "crypto";

export interface WebhookVerificationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validates an incoming ERP webhook request signature and protects against replay attacks.
 *
 * @param rawBody - Exact string payload received in HTTP request body
 * @param signatureHeader - Value from X-ERP-Signature or X-Hub-Signature-256 header (e.g. "sha256=abcdef...")
 * @param timestampHeader - Timestamp header in epoch seconds or milliseconds
 * @param webhookSecret - Shared secret key configured for the institution
 * @param maxAgeSeconds - Max allowed age of the request to prevent replay attacks (default: 300s / 5 mins)
 */
export function verifyERPWebhook(
  rawBody: string,
  signatureHeader: string | null | undefined,
  timestampHeader: string | number | null | undefined,
  webhookSecret: string,
  maxAgeSeconds = 300
): WebhookVerificationResult {
  if (!webhookSecret) {
    return { isValid: false, error: "Webhook secret is not configured for this institution." };
  }

  if (!signatureHeader) {
    return { isValid: false, error: "Missing required signature header (X-ERP-Signature)." };
  }

  // 1. Replay Attack Protection: Timestamp check
  if (timestampHeader !== undefined && timestampHeader !== null) {
    const tsNum = typeof timestampHeader === "string" ? Number(timestampHeader) : timestampHeader;
    if (isNaN(tsNum)) {
      return { isValid: false, error: "Malformed timestamp header." };
    }

    // Convert epoch milliseconds to seconds if needed
    const timestampSec = tsNum > 1e11 ? Math.floor(tsNum / 1000) : tsNum;
    const currentSec = Math.floor(Date.now() / 1000);
    const ageSeconds = Math.abs(currentSec - timestampSec);

    if (ageSeconds > maxAgeSeconds) {
      return {
        isValid: false,
        error: `Timestamp out of bounds (age: ${ageSeconds}s > ${maxAgeSeconds}s). Possible replay attack.`,
      };
    }
  }

  // 2. Normalize signature (strip optional "sha256=" prefix)
  const normalizedSig = signatureHeader.replace(/^sha256=/, "").trim().toLowerCase();

  // 3. Compute expected HMAC-SHA256 signature
  const hmac = crypto.createHmac("sha256", webhookSecret);
  // Include timestamp in signature if timestamp is provided, standard practice (e.g. Stripe, Slack)
  const dataToSign = timestampHeader ? `${timestampHeader}.${rawBody}` : rawBody;
  hmac.update(dataToSign);
  const expectedSig = hmac.digest("hex").toLowerCase();

  // Fallback check without timestamp in payload in case ERP provider only signs raw body
  const altHmac = crypto.createHmac("sha256", webhookSecret);
  altHmac.update(rawBody);
  const altExpectedSig = altHmac.digest("hex").toLowerCase();

  try {
    const sigBuffer = Buffer.from(normalizedSig, "hex");
    const expectedBuffer = Buffer.from(expectedSig, "hex");
    const altBuffer = Buffer.from(altExpectedSig, "hex");

    const matchesPrimary =
      sigBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, expectedBuffer);

    const matchesAlt =
      sigBuffer.length === altBuffer.length &&
      crypto.timingSafeEqual(sigBuffer, altBuffer);

    if (!matchesPrimary && !matchesAlt) {
      return { isValid: false, error: "Invalid webhook HMAC signature. Payload tampering detected." };
    }

    return { isValid: true };
  } catch {
    return { isValid: false, error: "Failed to compare signature digests." };
  }
}
