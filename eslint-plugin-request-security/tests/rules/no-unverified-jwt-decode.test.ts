import {
  RULE_NAME,
  noUnverifiedJwtDecodeRule
} from "../../src/rules/no-unverified-jwt-decode";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noUnverifiedJwtDecodeRule, {
  valid: [
    { code: 'import jwt from "jsonwebtoken"; jwt.verify(token, key);' },
    { code: 'import { decode } from "base64"; decode(text);' },
    { code: "Buffer.decode(x);" }
  ],
  invalid: [
    { code: "jwt.decode(token);", errors: [{ messageId: "unverified" }] },
    {
      code: 'import tokens from "jsonwebtoken"; tokens.decode(token);',
      errors: [{ messageId: "unverified" }]
    },
    {
      code: 'import { decode as read } from "jsonwebtoken"; read(token);',
      errors: [{ messageId: "unverified" }]
    },
    {
      code: 'import { decodeJwt } from "jose"; decodeJwt(token);',
      errors: [{ messageId: "unverified" }]
    }
  ]
});
