import assert from "node:assert/strict";
import { isFutureAgendaDateTime } from "../../client/src/lib/agendaDateTime";

const now = new Date("2026-12-11T15:30:00Z"); // Recife: 12:30
assert.equal(isFutureAgendaDateTime("2026-12-11T12:30", "America/Recife", now), false);
assert.equal(isFutureAgendaDateTime("2026-12-11T12:29", "America/Recife", now), false);
assert.equal(isFutureAgendaDateTime("2026-12-11T12:31", "America/Recife", now), true);
assert.equal(isFutureAgendaDateTime("2026-12-11T15:31", "UTC", now), true);
assert.equal(isFutureAgendaDateTime("2026-02-30T12:31", "America/Recife", now), false);
assert.equal(isFutureAgendaDateTime("2026-12-11T25:00", "America/Recife", now), false);
assert.equal(isFutureAgendaDateTime("2026-12-11T12:31", "fuso-invalido", now), false);
