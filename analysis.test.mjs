import test from "node:test";
import assert from "node:assert/strict";
import handler from "./api/analysis.js";

test("OpenAI: validazione, risposta e gestione errori senza traffico esterno", async (t) => {
  const req = {
    method: "POST",
    headers: { authorization: "Bearer sk-TEST_DUMMY_VALUE" },
    body: { rows: [[1, 0, 2, "Dritto", 3]] },
  };
  const res = {
    code: 200,
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    end() {},
    json(data) {
      this.data = data;
    },
  };
  const remote = t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      status: "completed",
      output: [{ content: [{ type: "output_text", text: "Prova" }] }],
    }),
  );
  await handler({ ...req, headers: {} }, res);
  assert.equal(res.code, 400);
  assert.equal(remote.mock.callCount(), 0);
  await handler(req, res);
  assert.deepEqual(res.data, { text: "Prova" });
  const [url, opts] = remote.mock.calls[0].arguments;
  assert.equal(url, "https://api.openai.com/v1/responses");
  assert.equal(JSON.parse(opts.body).store, false);
  assert.deepEqual(JSON.parse(JSON.parse(opts.body).input), req.body.rows);
  remote.mock.mockImplementation(
    async () => new Response(null, { status: 401 }),
  );
  await handler(req, res);
  assert.equal(res.code, 401);
});
