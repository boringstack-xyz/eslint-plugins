import {
  RULE_NAME,
  externalCallNeedsTimeoutRule
} from "../../src/rules/external-call-needs-timeout";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, externalCallNeedsTimeoutRule, {
  valid: [
    { code: "fetch(url, { signal: AbortSignal.timeout(1000) });" },
    { code: "axios.post(url, body, { timeout: 1000 });" },
    { code: "axios.create({ baseURL, timeout: 1000 });" },
    { code: "axios({ url, timeout: 1000 });" },
    { code: "const o = { timeout: 1 }; axios.get(url, { ...o });" },
    { code: "client.get(url);" },
    { code: "axios.isAxiosError(error);" }
  ],
  invalid: [
    { code: "fetch(url);", errors: [{ messageId: "unbounded" }] },
    {
      code: "fetch(url, { method: 'POST' });",
      errors: [{ messageId: "unbounded" }]
    },
    { code: "globalThis.fetch(url);", errors: [{ messageId: "unbounded" }] },
    {
      code: "axios.get(url, { responseType: 'arraybuffer' });",
      errors: [{ messageId: "unbounded" }]
    },
    {
      code: "axios.post(url, { signal: 'a payload field' });",
      errors: [{ messageId: "unbounded" }]
    },
    {
      code: "axios.post(url, { signal: 'a payload field' }, { headers });",
      errors: [{ messageId: "unbounded" }]
    },
    {
      code: "axios.create({ baseURL });",
      errors: [{ messageId: "unbounded" }]
    },
    { code: "axios(url);", errors: [{ messageId: "unbounded" }] }
  ]
});
