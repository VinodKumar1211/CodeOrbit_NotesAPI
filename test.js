// Automated smoke test: node test.js  (needs Node 18+, starts the app on a random port)
const assert = require("assert");
const os = require("os");
const path = require("path");
process.env.DATA_FILE = path.join(os.tmpdir(), `notes-test-${Date.now()}.json`);
const app = require("./server");

const server = app.listen(0, async () => {
  const base = `http://localhost:${server.address().port}`;
  const call = async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  try {
    let r = await call("POST", "/api/notes", { title: "Buy milk", content: "2 litres" });
    assert.strictEqual(r.status, 201); const id = r.body.id;
    r = await call("POST", "/api/notes", { content: "no title" });
    assert.strictEqual(r.status, 400);
    r = await call("POST", "/api/notes", "{bad json");
    assert.strictEqual(r.status, 400);
    r = await call("GET", "/api/notes");
    assert.strictEqual(r.body.length, 1);
    r = await call("GET", "/api/notes?q=milk");
    assert.strictEqual(r.body.length, 1);
    r = await call("GET", "/api/notes?q=zzz");
    assert.strictEqual(r.body.length, 0);
    r = await call("GET", `/api/notes/${id}`);
    assert.strictEqual(r.body.title, "Buy milk");
    r = await call("PUT", `/api/notes/${id}`, { content: "3 litres" });
    assert.strictEqual(r.body.content, "3 litres");
    r = await call("PUT", `/api/notes/${id}`, {});
    assert.strictEqual(r.status, 400);
    r = await call("PUT", "/api/notes/999", { title: "x" });
    assert.strictEqual(r.status, 404);
    r = await call("DELETE", `/api/notes/${id}`);
    assert.strictEqual(r.status, 200);
    r = await call("GET", `/api/notes/${id}`);
    assert.strictEqual(r.status, 404);
    console.log("All Notes API tests passed.");
  } catch (e) {
    console.error("TEST FAILED:", e.message); process.exitCode = 1;
  } finally { server.close(); }
});
