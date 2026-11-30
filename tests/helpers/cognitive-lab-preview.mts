/** Local synthetic UI QA only. Never imported by production.
 * Login/patient navigation: existing visual fixture.
 * Lab reads/writes: REAL Functions, middleware, encryption, migrations and SQLite.
 * The first committed Lab write returns 503 to exercise an uncertain acknowledgement.
 */
import { resolve } from "node:path";
import { fixture } from "../unit/_multiclinic-fixture";
import {
  onRequestGet,
  onRequestPost,
} from "../../functions/api/live/events/index";
import { startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi } from "../../scripts/lib/synthetic-clinical-api.mjs";

const f = await fixture();
const clinic = "clinic-sintetica-alfa";
f.raw
  .prepare(
    "INSERT INTO clinics (id, slug, name, created_by_user_id) VALUES (?, ?, ?, 'owner-a')",
  )
  .run(clinic, clinic, "Clínica Sintética Alfa");
f.raw
  .prepare(
    "INSERT INTO clinic_memberships (clinic_id, user_id, role) VALUES (?, 'owner-a', 'owner')",
  )
  .run(clinic);
for (const id of ["paciente-sintetico-alfa", "paciente-sintetico-bravo"]) {
  f.raw
    .prepare(
      "INSERT INTO live_patients (id, clinic_id, created_by_user_id, profile_encrypted) VALUES (?, ?, 'owner-a', 'synthetic-profile')",
    )
    .run(id, clinic);
}
const shell = createSyntheticClinicalApi();
let loseFirstAcknowledgement = true;
const portIndex = process.argv.indexOf("--port");
await startStaticServer(resolve("dist/cognitive-preview"), {
  port: Number(
    (portIndex >= 0 ? process.argv[portIndex + 1] : undefined) ||
      process.env.PORT ||
      5000,
  ),
  apiHandler: async (request, response, pathname, params) => {
    if (pathname !== "/api/live/events")
      return shell(request, response, pathname, params);
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString())
      : undefined;
    const call = () =>
      f.call(
        "owner-a",
        (request.method === "POST" ? onRequestPost : onRequestGet) as never,
        pathname + "?" + params.toString(),
        request.method,
        body,
        clinic,
      );
    let result = await call();
    if (result.status === 401) {
      await f.renewSession("owner-a");
      result = await call();
    }
    if (
      request.method === "POST" &&
      result.status === 201 &&
      loseFirstAcknowledgement
    ) {
      loseFirstAcknowledgement = false;
      response.writeHead(503, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      response.end(
        JSON.stringify({
          error: "Falha sintética após commit. Repita a mesma gravação.",
        }),
      );
    } else {
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(await result.text());
    }
    return true;
  },
});
console.log(
  "Synthetic Cognitive Lab QA listening; no production credentials or records.",
);
