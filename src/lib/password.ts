import { supabase } from "@/integrations/supabase/client";

type PasswordContext = {
  email?: string;
  fullName?: string;
};

export type PasswordRequirement = {
  id: string;
  label: string;
  passed: boolean;
};

const COMMON_PASSWORDS = new Set([
  "password",
  "123456",
  "123456789",
  "qwerty",
  "12345678",
  "111111",
  "123123",
  "abc123",
  "password1",
  "1234567",
  "12345",
  "1234567890",
  "qwerty123",
  "000000",
  "iloveyou",
  "admin",
  "welcome",
  "monkey",
  "dragon",
  "football",
]);

const baseRequirements = (password: string): PasswordRequirement[] => [
  {
    id: "length",
    label: "At least 12 characters",
    passed: password.length >= 12,
  },
  {
    id: "lower",
    label: "At least 1 lowercase letter",
    passed: /[a-z]/.test(password),
  },
  {
    id: "upper",
    label: "At least 1 uppercase letter",
    passed: /[A-Z]/.test(password),
  },
  {
    id: "number",
    label: "At least 1 number",
    passed: /\d/.test(password),
  },
  {
    id: "symbol",
    label: "At least 1 symbol",
    passed: /[^A-Za-z0-9]/.test(password),
  },
];

const personalInfoRequirement = (password: string, context?: PasswordContext): PasswordRequirement => {
  const normalized = password.toLowerCase();
  const emailPart = context?.email?.split("@")[0]?.toLowerCase() ?? "";
  const nameParts = context?.fullName
    ?.toLowerCase()
    .split(/\s+/)
    .filter((part) => part.length >= 3) ?? [];

  const containsEmail = emailPart.length >= 3 && normalized.includes(emailPart);
  const containsName = nameParts.some((part) => normalized.includes(part));

  return {
    id: "personal",
    label: "Does not include your name or email",
    passed: password.length === 0 ? false : !(containsEmail || containsName),
  };
};

const commonPasswordRequirement = (password: string): PasswordRequirement => ({
  id: "common",
  label: "Not a common password",
  passed: password.length === 0 ? false : !COMMON_PASSWORDS.has(password.toLowerCase()),
});

export type PasswordEvaluation = {
  requirements: PasswordRequirement[];
  score: number;
  isValid: boolean;
};

export const evaluatePassword = (password: string, context?: PasswordContext): PasswordEvaluation => {
  const requirements = [
    ...baseRequirements(password),
    personalInfoRequirement(password, context),
    commonPasswordRequirement(password),
  ];
  const passedCount = requirements.filter((req) => req.passed).length;
  const score = requirements.length === 0 ? 0 : Math.round((passedCount / requirements.length) * 4);
  const isValid = requirements.every((req) => req.passed);

  return { requirements, score, isValid };
};

const leakCheckCache = new Map<string, { breached: boolean; count: number }>();

const sha1Hex = async (value: string): Promise<string> => {
  if (!crypto?.subtle) {
    throw new Error("Secure hashing is unavailable in this browser.");
  }
  const data = new TextEncoder().encode(value);
  const buffer = await crypto.subtle.digest("SHA-1", data);
  const hashArray = Array.from(new Uint8Array(buffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
};

export const checkLeakedPassword = async (password: string) => {
  const hash = await sha1Hex(password);
  if (leakCheckCache.has(hash)) {
    return leakCheckCache.get(hash)!;
  }

  const { data, error } = await supabase.functions.invoke("check-password", {
    body: { hash },
  });

  if (error) {
    throw error;
  }

  const result = {
    breached: Boolean(data?.breached),
    count: Number(data?.count ?? 0),
  };

  leakCheckCache.set(hash, result);
  return result;
};
