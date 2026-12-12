#!/usr/bin/env node
// Developer tool. Reads a LOCAL copy of Whop's pinned OpenAPI file and writes the small subset the
// tests check every fake-Whop request against (test/fixtures/whop-openapi-subset.json).
//
//   node scripts/dev/extract-openapi-subset.mjs /path/to/openapi.json
//
// It never calls Whop and never reads a key. The pinned file is:
//   https://raw.githubusercontent.com/whopio/whop-mcp-server/main/packages/server/inputs/openapi.json
//   commit 4365b881230dc07895f16b32ad6e81c0f4ad4489, sha256 87491af3...14972 (docs/DESIGN.md section 2).

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const OPS = [
  // runtime key
  "createAccount", "retrieveAccount", "listAccounts", "createAccountLink", "createProduct", "updateProduct",
  "createCheckoutConfiguration", "deleteCheckoutConfiguration", "retrievePayment", "listPayments", "refundPayment",
  // read-only check and setup key
  "retrieveRequestingAccount", "listPermissions", "retrieveAccountFees", "updateAccountFees",
  "listWebhooks", "createWebhook", "testWebhook",
];

const file = process.argv[2];
if (!file) {
  console.error("usage: extract-openapi-subset.mjs <openapi.json>");
  process.exit(2);
}
const raw = readFileSync(file);
const sha256 = createHash("sha256").update(raw).digest("hex");
const spec = JSON.parse(raw.toString("utf8"));

function res(node) {
  if (!node || !node.$ref) return node;
  let o = spec;
  for (const part of node.$ref.replace(/^#\//, "").split("/")) o = o[part];
  return o;
}

function lite(node, depth) {
  node = res(node);
  if (!node || typeof node !== "object") return {};
  const alts = node.anyOf || node.oneOf;
  if (alts) {
    const real = alts.map(res).filter((a) => a && a.type !== "null");
    const nullable = alts.some((a) => res(a) && res(a).type === "null");
    if (real.length === 1) {
      const out = lite(real[0], depth);
      if (nullable) out.nullable = true;
      if (node.description && !out.description) out.description = node.description.slice(0, 200);
      return out;
    }
    return { anyOf: real.map((a) => lite(a, depth - 1)), nullable };
  }
  if (node.allOf) {
    const merged = { type: "object", properties: {}, required: [] };
    for (const part of node.allOf.map(res)) {
      Object.assign(merged.properties, part.properties || {});
      merged.required.push(...(part.required || []));
    }
    return lite(merged, depth);
  }
  const out = {};
  let types = Array.isArray(node.type) ? node.type.slice() : node.type ? [node.type] : [];
  if (types.includes("null")) {
    out.nullable = true;
    types = types.filter((t) => t !== "null");
  }
  if (types.length) out.type = types.length === 1 ? types[0] : types;
  if (node.enum) out.enum = node.enum.filter((v) => v !== null);
  if (node.maxLength !== undefined) out.maxLength = node.maxLength;
  if (node.maximum !== undefined) out.maximum = node.maximum;
  if (node.format) out.format = node.format;
  if (node.description) out.description = node.description.slice(0, 200);
  if (depth > 0 && node.properties) {
    out.properties = {};
    for (const [k, v] of Object.entries(node.properties)) out.properties[k] = lite(v, depth - 1);
    if (node.required && node.required.length) out.required = node.required.slice();
  } else if (node.properties) {
    out.propertyNames = Object.keys(node.properties);
    if (node.required) out.required = node.required.slice();
  }
  if (node.items && depth > 0) out.items = lite(node.items, depth - 1);
  if (node.additionalProperties !== undefined) {
    out.additionalProperties = typeof node.additionalProperties === "object" ? true : node.additionalProperties;
  }
  return out;
}

// Drops schema keywords only. A `properties` map is a map of field names, so a field called "description" or
// "enum" (createProduct has one) is kept.
function stripKeyword(keyword) {
  const strip = (node, inProperties = false) => {
    if (!node || typeof node !== "object") return node;
    if (Array.isArray(node)) return node.map((n) => strip(n));
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (!inProperties && k === keyword) continue;
      out[k] = strip(v, !inProperties && k === "properties");
    }
    return out;
  };
  return strip;
}
const stripEnums = stripKeyword("enum");
const stripDescriptions = stripKeyword("description");

const operations = {};
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(item)) {
    if (!op || typeof op !== "object" || !OPS.includes(op.operationId)) continue;
    const params = [...(item.parameters || []), ...(op.parameters || [])].map(res);
    const out = {
      operationId: op.operationId,
      method: method.toUpperCase(),
      path,
      scopes: (op.security || []).map((s) => s.bearerAuth || []),
      headers: params.filter((p) => p.in === "header").map((p) => p.name),
      pathParams: params.filter((p) => p.in === "path").map((p) => p.name),
      query: Object.fromEntries(
        params.filter((p) => p.in === "query").map((p) => [p.name, { required: !!p.required, ...lite(p.schema, 1) }]),
      ),
    };
    if (op.requestBody) {
      const schema = res(op.requestBody).content["application/json"].schema;
      out.body = stripDescriptions(lite(schema, op.operationId === "updateAccountFees" ? 2 : 4));
    }
    const okCode = Object.keys(op.responses).find((c) => c.startsWith("2"));
    const okResp = res(op.responses[okCode]);
    const content = okResp && okResp.content && okResp.content["application/json"];
    // Responses are kept for reference only (types and required fields); descriptions and enums are dropped.
    out.response = { status: Number(okCode), ...(content ? stripEnums(stripDescriptions(lite(content.schema, 1))) : {}) };
    operations[op.operationId] = out;
  }
}

const missing = OPS.filter((o) => !operations[o]);
if (missing.length) {
  console.error("operations not found in the spec:", missing.join(", "));
  process.exit(1);
}

const subset = {
  source: "https://raw.githubusercontent.com/whopio/whop-mcp-server/main/packages/server/inputs/openapi.json",
  sha256,
  apiVersionDate: spec.info["x-api-version-date"],
  servers: (spec.servers || []).map((s) => s.url),
  operations,
  webhookEnvelope: lite(res(spec.webhooks["payment.succeeded"].post.requestBody).content["application/json"].schema, 1),
  schemas: {
    Money: lite(spec.components.schemas.Money, 1),
    PaymentListItemApplicationFee: lite(spec.components.schemas.PaymentListItem.properties.application_fee, 1),
    // Every payment substatus and status Whop can send: the derive tests walk all of them.
    FriendlyReceiptStatus: { enum: res(spec.components.schemas.FriendlyReceiptStatus).enum.filter((v) => v !== null) },
    ReceiptStatus: { enum: res(spec.components.schemas.ReceiptStatus).enum.filter((v) => v !== null) },
  },
  webhookEvents: Object.keys(spec.webhooks),
  createWebhookEvents: res(res(spec.paths["/webhooks"].post.requestBody).content["application/json"].schema.properties.events.items).enum,
};

const here = dirname(fileURLToPath(import.meta.url));
const outFile = join(here, "..", "..", "test", "fixtures", "whop-openapi-subset.json");
writeFileSync(outFile, JSON.stringify(subset, null, 1) + "\n");
console.log("wrote", outFile, "from spec sha256", sha256);

// Every permission name Whop defines: the read-only check asks about ALL of them, so a key granted
// anything beyond the runtime list is caught (scripts/whop-readonly-check.mjs).
const actionsFile = join(here, "..", "whop-permission-actions.json");
const actions = res(spec.components.schemas.PermissionAction).enum.filter((v) => typeof v === "string");
writeFileSync(actionsFile, JSON.stringify({ source: subset.source, sha256, actions }, null, 1) + "\n");
console.log("wrote", actionsFile, `(${actions.length} names)`);
