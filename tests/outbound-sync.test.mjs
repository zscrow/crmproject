import test from "node:test";
import assert from "node:assert/strict";
import { syncOutbound } from "../server/crm/outbound.mjs";

// Minimal D1 stand-in: routes each SQL statement to a handler by a substring match.
function fakeDb(handlers, onWrite = () => {}) {
  return {
    prepare(sql) {
      const handler = Object.entries(handlers).find(([key]) =>
        sql.includes(key),
      )?.[1];
      const stmt = {
        bind: (...args) => {
          stmt.args = args;
          return stmt;
        },
        all: async () => ({ results: handler ? (handler.rows?.() ?? []) : [] }),
        first: async () => (handler?.first ? handler.first() : null),
        run: async () => {
          if (sql.startsWith("UPDATE klivo_workspaces")) onWrite(stmt.args);
          return { meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };
}

test("a confirmed send clears the waiting state even when no inbound message was recorded", async () => {
  const state = {
    contacts: [
      {
        id: "c1",
        waitingSince: "2026-12-01T10:00:00.000Z",
        queueState: "Sem resposta",
        lastInboundAt: undefined,
      },
    ],
    messages: { c1: [] },
  };
  const row = {
    contact_id: "c1",
    operation_id: "op-1",
    status: "sent",
    message_id: "wamid.1",
    error_code: null,
    created_at: "2026-12-02T10:00:00.000Z",
    message_json: JSON.stringify({
      id: "out-op-1",
      direction: "outbound",
      type: "text",
      text: "Olá",
    }),
  };
  let saved = null;
  const db = fakeDb(
    {
      "FROM events e": { rows: () => [] },
      "SELECT 1 AS found FROM klivo_outbox": { first: () => null },
      "SELECT state_json,revision": {
        first: () => ({ state_json: JSON.stringify(state), revision: 1 }),
      },
      "FROM klivo_outbox WHERE workspace_id=? ORDER BY": {
        rows: () => [row],
      },
    },
    (args) => {
      saved = JSON.parse(args[0]);
    },
  );
  await syncOutbound(db, "ws-1");
  assert.ok(saved, "the projected state must be saved");
  assert.equal(saved.contacts[0].waitingSince, null);
  assert.equal(saved.contacts[0].queueState, "Em atendimento");
  assert.equal(saved.messages.c1[0].delivery, "sent");
});
