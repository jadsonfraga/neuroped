/**
 * Pacientes LIVE: duplicidade silenciosa por nome + nascimento.
 *
 * A criação calculava `patient_identity_hash` (blind index normalizado:
 * NFKC, caixa baixa, espaços colapsados) mas inseria sem conferir se já
 * existia cadastro ativo com o mesmo hash na mesma clínica. O índice
 * `idx_live_patients_identity_hash` não é único, então o mesmo paciente
 * podia ser cadastrado duas vezes sem nenhum aviso, partindo o prontuário.
 *
 * Correção (só servidor, sem migração/hash/schema/rota novos): antes do
 * INSERT, se houver cadastro ATIVO com o mesmo hash na mesma clínica,
 * recusar com 409 PATIENT_IDENTITY_CONFLICT. Homônimo legítimo (mesmo nome
 * e nascimento, pessoa diferente) entra com confirmação explícita
 * `confirmDuplicate: true` (booleano, não texto). Arquivado/mesclado não
 * bloqueia: ele não aparece na lista/busca e bloquear criaria um beco sem
 * saída na tela atual. Sem data de nascimento não há hash e nada muda.
 *
 * Limite conhecido: sem índice único, duas criações simultâneas podem
 * passar as duas (corrida). Índice único exige decisão e deduplicação
 * prévia dos cadastros existentes; fora deste escopo.
 *
 * Dados 100% sintéticos. Rodar:
 * node --import tsx --test tests/unit/patient-duplicate-identity.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";
import { onRequestPost } from "../../functions/api/live/patients/index";

type Fixture = Awaited<ReturnType<typeof fixture>>;

function create(f: Fixture, user: string, clinicId: string, body: Record<string, unknown>) {
  return f.call(
    user,
    onRequestPost as never,
    `/api/live/patients?clinicId=${clinicId}`,
    "POST",
    { clinicId, ...body },
    clinicId,
  );
}

function countIn(f: Fixture, clinicId: string): number {
  return (f.raw
    .prepare("SELECT COUNT(*) AS n FROM live_patients WHERE clinic_id = ?")
    .get(clinicId) as { n: number }).n;
}

test("caracterização: cria 201 e referência externa duplicada continua 409", async () => {
  const f = await fixture();
  try {
    const first = await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Referência",
      birthDate: "2018-04-05",
      externalReference: "ref-sintetica-1",
    });
    assert.equal(first.status, 201, "primeira criação sintética é aceita");
    const before = countIn(f, ALFA);

    const duplicatedReference = await create(f, "owner-a", ALFA, {
      name: "Outro Paciente Sintético",
      birthDate: "2019-06-07",
      externalReference: "ref-sintetica-1",
    });
    assert.equal(duplicatedReference.status, 409, "referência externa duplicada é recusada");
    const body = await duplicatedReference.json() as { code?: string };
    assert.equal(body.code, "EXTERNAL_REFERENCE_CONFLICT");
    assert.equal(countIn(f, ALFA), before, "nada gravado na recusa");
  } finally {
    f.raw.close();
  }
});

test("mesmo nome e nascimento (caixa/espaços) é recusado 409 e não grava; confirmDuplicate booleano libera homônimo", async () => {
  const f = await fixture();
  try {
    const first = await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Duplicado",
      birthDate: "2017-03-04",
    });
    assert.equal(first.status, 201);
    const before = countIn(f, ALFA);

    const duplicate = await create(f, "owner-a", ALFA, {
      name: "  paciente   sintético   DUPLICADO ",
      birthDate: "2017-03-04",
    });
    assert.equal(duplicate.status, 409, "segunda criação idêntica não pode passar em silêncio");
    const duplicateBody = await duplicate.json() as { code?: string; error?: string };
    assert.equal(duplicateBody.code, "PATIENT_IDENTITY_CONFLICT");
    assert.match(duplicateBody.error ?? "", /já existe/i, "mensagem clara para a recepção");
    assert.equal(countIn(f, ALFA), before, "nenhum registro gravado na recusa");

    const textualConfirmation = await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Duplicado",
      birthDate: "2017-03-04",
      confirmDuplicate: "true",
    });
    assert.equal(textualConfirmation.status, 409, "confirmação precisa ser booleana explícita");
    assert.equal(countIn(f, ALFA), before);

    const homonym = await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Duplicado",
      birthDate: "2017-03-04",
      confirmDuplicate: true,
    });
    assert.equal(homonym.status, 201, "homônimo legítimo confirmado é aceito");
    assert.equal(countIn(f, ALFA), before + 1);
    const homonymId = (await homonym.json() as { id: string }).id;
    const audit = f.raw
      .prepare("SELECT metadata_json FROM saas_audit_log WHERE action = 'live_patient_create' AND target_id = ?")
      .get(homonymId) as { metadata_json: string } | undefined;
    assert.match(audit?.metadata_json ?? "", /duplicateIdentityConfirmed/, "confirmação fica auditada sem PHI");

    const third = await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Duplicado",
      birthDate: "2017-03-04",
    });
    assert.equal(third.status, 409, "sem confirmação, continua recusando");
    assert.equal(countIn(f, ALFA), before + 1);
  } finally {
    f.raw.close();
  }
});

test("isolamento: mesma identidade em outra clínica, nascimento diferente e sem nascimento não bloqueiam", async () => {
  const f = await fixture();
  try {
    assert.equal((await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Isolamento",
      birthDate: "2016-02-03",
    })).status, 201);

    assert.equal((await create(f, "owner-b", BETA, {
      name: "Paciente Sintético Isolamento",
      birthDate: "2016-02-03",
    })).status, 201, "hash é por clínica: outra clínica não é duplicidade");

    assert.equal((await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Isolamento",
      birthDate: "2016-02-04",
    })).status, 201, "nascimento diferente é outra identidade");

    assert.equal((await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Sem Nascimento",
    })).status, 201);
    assert.equal((await create(f, "owner-a", ALFA, {
      name: "Paciente Sintético Sem Nascimento",
    })).status, 201, "sem nascimento não há hash e o comportamento atual se mantém");
  } finally {
    f.raw.close();
  }
});

test("cadastro arquivado ou mesclado não bloqueia novo cadastro com a mesma identidade", async () => {
  const f = await fixture();
  try {
    const identity = { name: "Paciente Sintético Arquivado", birthDate: "2015-01-02" };
    const first = await create(f, "owner-a", ALFA, identity);
    assert.equal(first.status, 201);
    const firstId = (await first.json() as { id: string }).id;
    f.raw.prepare("UPDATE live_patients SET status = 'archived' WHERE id = ?").run(firstId);

    const afterArchive = await create(f, "owner-a", ALFA, identity);
    assert.equal(afterArchive.status, 201, "arquivado é invisível na busca; bloquear seria beco sem saída");
    const secondId = (await afterArchive.json() as { id: string }).id;
    f.raw.prepare("UPDATE live_patients SET status = 'merged' WHERE id = ?").run(secondId);

    const afterMerge = await create(f, "owner-a", ALFA, identity);
    assert.equal(afterMerge.status, 201, "mesclado também não bloqueia");
  } finally {
    f.raw.close();
  }
});

test("acento não fura a duplicidade: João e Joao com mesmo nascimento colidem", async () => {
  const f = await fixture();
  try {
    const first = await create(f, "owner-a", ALFA, {
      name: "João Sintético Acento",
      birthDate: "2016-02-03",
    });
    assert.equal(first.status, 201);
    const before = countIn(f, ALFA);

    const semAcento = await create(f, "owner-a", ALFA, {
      name: "Joao Sintetico Acento",
      birthDate: "2016-02-03",
    });
    assert.equal(semAcento.status, 409, "nome sem acento é a mesma identidade");
    const body = await semAcento.json() as { code?: string };
    assert.equal(body.code, "PATIENT_IDENTITY_CONFLICT");
    assert.equal(countIn(f, ALFA), before, "nenhum registro gravado na recusa");
  } finally {
    f.raw.close();
  }
});
