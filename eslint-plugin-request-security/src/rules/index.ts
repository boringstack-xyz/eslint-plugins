import { externalCallNeedsTimeoutRule } from "./external-call-needs-timeout";
import { noAccountFromRequestRule } from "./no-account-from-request";
import { noRateLimitKeyFromHeaderRule } from "./no-rate-limit-key-from-header";
import { noUnsafeCsvRule } from "./no-unsafe-csv";
import { noUnsafeSqlRule } from "./no-unsafe-sql";
import { noUnsafeUrlRule } from "./no-unsafe-url";
import { noUnverifiedJwtDecodeRule } from "./no-unverified-jwt-decode";
import { requestSpreadFirstRule } from "./request-spread-first";

export const rules = {
  "external-call-needs-timeout": externalCallNeedsTimeoutRule,
  "no-account-from-request": noAccountFromRequestRule,
  "no-rate-limit-key-from-header": noRateLimitKeyFromHeaderRule,
  "no-unsafe-csv": noUnsafeCsvRule,
  "no-unsafe-sql": noUnsafeSqlRule,
  "no-unsafe-url": noUnsafeUrlRule,
  "no-unverified-jwt-decode": noUnverifiedJwtDecodeRule,
  "request-spread-first": requestSpreadFirstRule
};
