import assert from "node:assert/strict";
import test from "node:test";

delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
delete process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;

const ai = await import("@workspace/integrations-openai-ai-server");
const { batchProcess, isTransientError } = await import("@workspace/integrations-openai-ai-server/batch");

test("the AI client loads without a key and fails with a clear message on use", () => {
  assert.throws(() => ai.openai.chat, (err: unknown) => ai.isAiAuthError(err));
  assert.equal(ai.describeAiError(new ai.AiConfigError()), "AI provider key is invalid or missing");
  assert.equal(ai.describeAiError(Object.assign(new Error("401 Incorrect API key"), { status: 401 })), ai.AI_KEY_ERROR_MESSAGE);
});

test("rate limits, 5xx and timeouts are transient; auth and bad requests are not", () => {
  assert.equal(isTransientError(Object.assign(new Error("x"), { status: 429 })), true);
  assert.equal(isTransientError(Object.assign(new Error("x"), { status: 503 })), true);
  assert.equal(isTransientError(Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" })), true);
  assert.equal(isTransientError(Object.assign(new Error("x"), { status: 401 })), false);
  assert.equal(isTransientError(Object.assign(new Error("x"), { status: 400 })), false);
  assert.equal(isTransientError(new Error("AI response was not JSON")), false);
});

test("batchProcess retries transient errors and reports final failures per item", async () => {
  const calls = new Map<number, number>();
  const failed: number[] = [];
  const results = await batchProcess(
    [1, 2, 3],
    async (n) => {
      calls.set(n, (calls.get(n) ?? 0) + 1);
      if (n === 1 && calls.get(n)! < 2) throw Object.assign(new Error("busy"), { status: 500 });
      if (n === 2) throw Object.assign(new Error("bad key"), { status: 401 });
      return n * 10;
    },
    {
      concurrency: 2,
      retries: 2,
      minTimeout: 1,
      maxTimeout: 1,
      onFailure: (_err, n) => {
        failed.push(n);
        return -1;
      },
    },
  );
  assert.deepEqual(results, [10, -1, 30]);
  assert.equal(calls.get(1), 2, "transient error retried");
  assert.equal(calls.get(2), 1, "auth error not retried");
  assert.deepEqual(failed, [2]);
});
