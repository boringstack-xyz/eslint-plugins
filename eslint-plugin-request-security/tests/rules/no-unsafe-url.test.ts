import { RULE_NAME, noUnsafeUrlRule } from "../../src/rules/no-unsafe-url";
import { ruleTester } from "../test-utils/ruleTester";

ruleTester.run(RULE_NAME, noUnsafeUrlRule, {
  valid: [
    {
      code: "client.get(`/v1/accounts/${toPathSegment(a)}/status`);",
      options: [
        {
          encoders: ["encodeURIComponent", "toPathSegment"],
          urlBuilders: ["toQueryString"]
        }
      ]
    },
    {
      code: "client.get(`/v1/x?${toQueryString({ a })}`);",
      options: [
        {
          encoders: ["encodeURIComponent", "toPathSegment"],
          urlBuilders: ["toQueryString"]
        }
      ]
    },
    { code: "const p = new URLSearchParams({ a }); client.get(`/v1/x?${p}`);" },
    {
      code: "const p = new URLSearchParams({ a }); client.get(`/v1/x?${p.toString()}`);"
    },
    { code: "const f = (q: URLSearchParams) => client.get(`/v1/x?${q}`);" },
    { code: "fetch(`${config.API}/v1/x/${encodeURIComponent(a)}`);" },
    { code: "fetch(`${process.env.API}/v1/x`);" },
    {
      code: "fetch(`${BASE_URL}/v1/x`);",
      options: [{ baseUrls: ["BASE_URL"] }]
    },
    {
      code: "const base = (id: string) => `/v1/${encodeURIComponent(id)}`; client.get(`${base(a)}/config`);"
    },
    { code: "const href = `https://${address}`;" },
    { code: "logger.info(`Done with ${a}/${b}`);" },
    { code: "html`/v1/${a}`;" }
  ],
  invalid: [
    {
      code: "client.get(`/v1/accounts/${a}`);",
      errors: [{ messageId: "raw" }]
    },
    {
      code: "class C { f(id: string) { return this.get(`/v2/accounts/${a}/sources/${encodeURIComponent(id)}`); } }",
      errors: [{ messageId: "raw" }]
    },
    {
      code: "client.request({ url: `v1/x/${req.params.id}/syncs` });",
      errors: [{ messageId: "raw" }]
    },
    {
      code: 'client.request({ url: "/v1/plans/" + planId });',
      errors: [{ messageId: "raw" }]
    },
    {
      code: "const url = `/v1/x/${ok ? encodeURIComponent(a) : a}`;",
      errors: [{ messageId: "raw" }]
    },
    {
      code: "const url = `/v1/x?stage=${stage}`;",
      errors: [{ messageId: "raw" }]
    },
    {
      code: "const base = (id: string) => `/v1/${id}`; client.get(`${base(encodeURIComponent(a))}/config`);",
      errors: [{ messageId: "raw" }, { messageId: "raw" }]
    },
    {
      code: "let id = encodeURIComponent(a); id = b; client.get(`/v1/${id}`);",
      errors: [{ messageId: "raw" }]
    }
  ]
});
