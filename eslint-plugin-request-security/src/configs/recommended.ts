export const recommendedRules = {
  "request-security/external-call-needs-timeout": "error",
  "request-security/no-account-from-request": "error",
  "request-security/no-rate-limit-key-from-header": "error",
  "request-security/no-unsafe-csv": "error",
  "request-security/no-unsafe-sql": "error",
  "request-security/no-unsafe-url": "error",
  "request-security/no-unverified-jwt-decode": "error",
  "request-security/request-spread-first": "error"
} as const;
