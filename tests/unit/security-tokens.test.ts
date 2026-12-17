import { describe, expect, it } from "vitest";
import {
  generateAccessToken,
  hashPassword,
  hashToken,
  maskEmail,
  maskPhone,
  verifyPassword,
} from "@/lib/security/tokens";

describe("guest access tokens", () => {
  it("is 32 random bytes encoded as URL-safe base64", () => {
    const token = generateAccessToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, "base64url")).toHaveLength(32);
  });

  it("never repeats", () => {
    const tokens = new Set(Array.from({ length: 500 }, () => generateAccessToken()));
    expect(tokens.size).toBe(500);
  });
});

describe("token hashing", () => {
  it("is a stable SHA-256 hex digest", () => {
    expect(hashToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("differs for different tokens and never contains the token", () => {
    const token = generateAccessToken();
    const hash = hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
    expect(hashToken(`${token}x`)).not.toBe(hash);
  });
});

describe("password hashing", () => {
  const stored = hashPassword("correct horse battery staple");

  it("stores a salted scrypt hash, never the password", () => {
    expect(stored).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(stored).not.toContain("correct horse");
  });

  it("uses a fresh salt each time", () => {
    expect(hashPassword("correct horse battery staple")).not.toBe(stored);
  });

  it("verifies the right password", () => {
    expect(verifyPassword("correct horse battery staple", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    expect(verifyPassword("correct horse battery stapler", stored)).toBe(false);
    expect(verifyPassword("", stored)).toBe(false);
  });

  it("rejects a missing stored hash", () => {
    expect(verifyPassword("anything", null)).toBe(false);
    expect(verifyPassword("anything", undefined)).toBe(false);
    expect(verifyPassword("anything", "")).toBe(false);
  });

  it.each(["plaintext", "bcrypt$aa$bb", "scrypt$$", "scrypt$abcd", "scrypt$abcd$"])(
    "rejects the malformed stored value %j",
    (value) => {
      expect(verifyPassword("anything", value)).toBe(false);
    },
  );

  it("rejects a tampered hash", () => {
    const [scheme, salt, hash] = stored.split("$") as [string, string, string];
    const flipped = (hash.startsWith("0") ? "1" : "0") + hash.slice(1);
    expect(verifyPassword("correct horse battery staple", `${scheme}$${salt}$${flipped}`)).toBe(
      false,
    );
  });
});

describe("masking for logs and notification records", () => {
  it("keeps only the country code and last two digits of a phone number", () => {
    expect(maskPhone("+232 76 123 489")).toBe("+232 •• ••• •89");
    expect(maskPhone("076123489")).toBe("076 •• ••• •89");
  });

  it("gives nothing away for very short numbers", () => {
    expect(maskPhone("123")).toBe("•••");
    expect(maskPhone("")).toBe("•••");
  });

  it("keeps only the first letter and the domain of an email address", () => {
    expect(maskEmail("mariama@example.test")).toBe("m•••@example.test");
  });

  it("gives nothing away for a malformed email address", () => {
    expect(maskEmail("not-an-email")).toBe("•••");
    expect(maskEmail("@example.test")).toBe("•••");
    expect(maskEmail("user@")).toBe("•••");
  });
});
