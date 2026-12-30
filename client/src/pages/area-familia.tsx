import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FamilyEvolutionChart } from "@/components/clinical/FamilyEvolutionChart";
import { SchoolEmptyState } from "@/components/escola/SchoolEmptyState";
import { SchoolSectionHeader } from "@/components/escola/SchoolSectionHeader";
import {
  FAMILY_ACCESS_LIMITS,
  filterNovidadesForFamily,
  type FamilyNewsItem,
} from "@shared/family-access";
import type { EvolutionChart } from "@shared/family-evolution";
import { prepareFamilyUpload } from "@/lib/familyUploadPrep";
import { localIsoDate } from "@/lib/clinicalDate";
import { PUBLIC_IDENTITY } from "@shared/public-identity";

/**
 * Área da família — login de 6 meses gerado na consulta.
 * A sessão guarda só o token (sessionStorage). Todo o conteúdo vem de
 * /api/public-family-access, sempre escopado à criança desta família.
 * Este espaço NÃO marca consultas: agendamento é com a recepção, pelo WhatsApp.
 */

const STORAGE_KEY = "family-access-session";

interface AreaInfo {
  clinicName: string;
  consultationDate: string;
  accessExpiresAt: string;
  remindersDue: string[];
  pendingForms: number;
  uploadsCount: number;
  receptionWhatsappDisplay: string;
  notice: string;
}
interface ThreadMessage {
  id: string;
  authorType: "family" | "staff" | "system";
  body: string;
  createdAt: string;
}
interface DiaryItem {
  id: string;
  entryDate: string;
  medicationName?: string | null;
  doseText?: string | null;
  takenAt?: string | null;
  medicationTaken?: boolean | null;
  sleepNotes?: string | null;
  behaviorNotes?: string | null;
}
interface DocItem {
  documentId: string;
  titulo: string;
  tipo: string;
  emitidoEm: string;
  texto: string;
}
interface FormItem {
  id: string;
  scaleId: string;
  status: string;
  expiresAt: string;
  submittedAt: string | null;
}
interface UploadItem {
  id: string;
  kind: string;
  fileName: string;
  createdAt: string;
}

function fmtDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}
function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export default function AreaFamiliaPage() {
  const [token, setToken] = useState<string>(
    () => sessionStorage.getItem(STORAGE_KEY) ?? "",
  );
  const [login, setLogin] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [area, setArea] = useState<AreaInfo | null>(null);
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [diary, setDiary] = useState<DiaryItem[]>([]);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [forms, setForms] = useState<FormItem[]>([]);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [chart, setChart] = useState<EvolutionChart | null>(null);
  const [chartNote, setChartNote] = useState("");
  const [news, setNews] = useState<FamilyNewsItem[]>([]);
  const [newsEnabled, setNewsEnabled] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [diaryForm, setDiaryForm] = useState({
    // Dia local (UTC-3): depois das 21h o ISO em UTC já é o dia seguinte, e é
    // à noite que a família registra sono e medicação.
    entryDate: localIsoDate(),
    medicationName: "",
    doseText: "",
    takenAt: "",
    // Sem resposta, sem dado: "não informado" nunca vira "tomou".
    medicationTaken: "",
    sleepNotes: "",
    behaviorNotes: "",
  });
  const [uploadKind, setUploadKind] = useState<"exame" | "relatorio-escola">(
    "exame",
  );
  const [uploadBusy, setUploadBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);
  const [diaryBusy, setDiaryBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [diaryStatus, setDiaryStatus] = useState("");
  const [chartState, setChartState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [uploadStatus, setUploadStatus] = useState("");

  const call = useCallback(
    async (path: string, init: RequestInit = {}, sessionToken = token) => {
      const response = await fetch(path, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          ...(sessionToken ? { Authorization: `Family ${sessionToken}` } : {}),
          ...(init.headers ?? {}),
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          (data as { error?: string }).error ??
            "Não foi possível concluir agora.",
        );
      return data;
    },
    [token],
  );

  const loadAll = useCallback(
    async (sessionToken: string) => {
      const areaData = (await call(
        "/api/public-family-access?view=area",
        {},
        sessionToken,
      )) as AreaInfo;
      setArea(areaData);
      const [
        msgs,
        diaryData,
        docsData,
        formsData,
        uploadsData,
        chartData,
        newsData,
      ] = await Promise.all([
        call("/api/public-family-access?view=messages", {}, sessionToken).catch(
          () => ({ data: [] }),
        ),
        call("/api/public-family-access?view=diary", {}, sessionToken).catch(
          () => ({ data: [] }),
        ),
        call(
          "/api/public-family-access?view=documents",
          {},
          sessionToken,
        ).catch(() => ({ data: [] })),
        call("/api/public-family-access?view=forms", {}, sessionToken).catch(
          () => ({ data: [] }),
        ),
        call("/api/public-family-access?view=uploads", {}, sessionToken).catch(
          () => ({ data: [] }),
        ),
        call(
          "/api/public-family-access?view=evolution",
          {},
          sessionToken,
        ).catch(() => null),
        call("/api/public-family-access?view=news", {}, sessionToken).catch(
          () => null,
        ),
      ]);
      setMessages((msgs as { data: ThreadMessage[] }).data ?? []);
      setDiary((diaryData as { data: DiaryItem[] }).data ?? []);
      setDocs((docsData as { data: DocItem[] }).data ?? []);
      setForms((formsData as { data: FormItem[] }).data ?? []);
      setUploads((uploadsData as { data: UploadItem[] }).data ?? []);
      if (chartData) {
        setChart((chartData as { data: EvolutionChart }).data);
        setChartNote((chartData as { note: string }).note ?? "");
        setChartState("ready");
      } else {
        setChartState("unavailable");
      }
      if (newsData) {
        const info = newsData as {
          enabled: boolean;
          ageBand: string | null;
          themes: string[];
          feedUrl: string;
        };
        setNewsEnabled(info.enabled);
        if (info.enabled) {
          try {
            const feed = (await (await fetch(info.feedUrl)).json()) as {
              itens?: Array<Record<string, unknown>>;
            };
            const items: FamilyNewsItem[] = (feed.itens ?? []).map(
              (item, index) => ({
                id: String(item.pmid ?? index),
                titulo: String(item.titulo ?? ""),
                url: String(item.url ?? ""),
                faixasEtarias: Array.isArray(item.faixasEtarias)
                  ? (item.faixasEtarias as string[])
                  : undefined,
                temas: Array.isArray(item.temas)
                  ? (item.temas as string[])
                  : undefined,
              }),
            );
            setNews(
              filterNovidadesForFamily(items, {
                ageBand: info.ageBand,
                themes: info.themes,
              }).slice(0, 10),
            );
          } catch {
            setNews([]);
          }
        }
      }
    },
    [call],
  );

  useEffect(() => {
    if (!token) return;
    loadAll(token).catch((e: Error) => {
      setError(e.message);
      sessionStorage.removeItem(STORAGE_KEY);
      setToken("");
    });
  }, [token, loadAll]);

  async function doLogin() {
    if (loginBusy) return;
    setError("");
    setLoginBusy(true);
    try {
      const data = (await call(
        "/api/public-family-access",
        {
          method: "POST",
          body: JSON.stringify({ login: login.trim(), code: code.trim() }),
        },
        "",
      )) as { sessionToken: string };
      sessionStorage.setItem(STORAGE_KEY, data.sessionToken);
      setToken(data.sessionToken);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível entrar.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function doLogout() {
    await call("/api/public-family-access?view=logout", {
      method: "POST",
      body: "{}",
    }).catch(() => undefined);
    sessionStorage.removeItem(STORAGE_KEY);
    setToken("");
    setArea(null);
  }

  async function sendMessage() {
    if (!newMessage.trim() || messageBusy) return;
    setError("");
    setMessageBusy(true);
    try {
      await call("/api/public-family-access?view=messages", {
        method: "POST",
        body: JSON.stringify({ body: newMessage }),
      });
      setNewMessage("");
      await loadAll(token);
    } catch (e) {
      // A mensagem continua no campo para a família tentar de novo.
      setError(
        e instanceof Error ? e.message : "Não foi possível enviar a mensagem.",
      );
    } finally {
      setMessageBusy(false);
    }
  }

  async function saveDiary() {
    if (diaryBusy) return;
    setError("");
    setDiaryStatus("");
    setDiaryBusy(true);
    try {
      await call("/api/public-family-access?view=diary", {
        method: "POST",
        body: JSON.stringify({
          entryDate: diaryForm.entryDate,
          medicationName: diaryForm.medicationName || undefined,
          doseText: diaryForm.doseText || undefined,
          takenAt: diaryForm.takenAt || undefined,
          medicationTaken:
            diaryForm.medicationName && diaryForm.medicationTaken
              ? diaryForm.medicationTaken === "sim"
              : undefined,
          sleepNotes: diaryForm.sleepNotes || undefined,
          behaviorNotes: diaryForm.behaviorNotes || undefined,
        }),
      });
      // Limpa o registro (mantém a data): um segundo toque não duplica.
      setDiaryForm((current) => ({
        entryDate: current.entryDate,
        medicationName: "",
        doseText: "",
        takenAt: "",
        medicationTaken: "",
        sleepNotes: "",
        behaviorNotes: "",
      }));
      setDiaryStatus("Registro salvo. A clínica vê no próximo acesso.");
      await loadAll(token);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível salvar o registro.",
      );
    } finally {
      setDiaryBusy(false);
    }
  }

  async function onUploadFile(input: HTMLInputElement) {
    const file = input.files?.[0] ?? null;
    // Limpa já: escolher o mesmo arquivo de novo volta a disparar o envio.
    input.value = "";
    if (!file || uploadBusy) return;
    setUploadStatus("");
    setError("");
    setUploadBusy(true);
    try {
      const prepared = await prepareFamilyUpload(
        file,
        FAMILY_ACCESS_LIMITS.maxUploadBytes,
      );
      if (!prepared.ok) {
        setError(prepared.message);
        return;
      }
      await call("/api/public-family-access?view=uploads", {
        method: "POST",
        body: JSON.stringify({
          kind: uploadKind,
          fileName: prepared.fileName,
          mimeType: prepared.mimeType,
          contentBase64: prepared.contentBase64,
        }),
      });
      setUploadStatus(`Arquivo “${prepared.fileName}” enviado à clínica.`);
      await loadAll(token);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível enviar o arquivo.",
      );
    } finally {
      setUploadBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="np-escola mx-auto max-w-md space-y-4 p-4">
        {/* div, não outro landmark main: a página já vive dentro do main do app. */}
        <Card>
          <CardHeader>
            {/* h1 real (Régua Visual V2, A2): o CardTitle é um div e a tela de
                login da família ficava sem título de nível 1 no DOM. Classes
                idênticas às do CardTitle — nenhuma mudança visual. */}
            <h1 className="text-xl font-semibold leading-tight tracking-[-0.02em]">Área da família</h1>
            <p className="text-sm text-muted-foreground">
              Entre com o login e o código que a clínica entregou na consulta. O
              acesso vale por 6 meses a partir da consulta; depois disso, um
              novo acesso é gerado na próxima consulta.
            </p>
          </CardHeader>
          <CardContent>
            {/* <form> para o Enter enviar, como em qualquer login. */}
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (login.trim() && code.trim()) void doLogin();
              }}
            >
            <label className="block space-y-1 text-sm">
              <span>Login</span>
              <Input
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="familia-xxxxxxxx"
                autoComplete="username"
              />
            </label>
            <label className="block space-y-1 text-sm">
              <span>Código de acesso</span>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="XXXX-XXXX"
                autoComplete="one-time-code"
              />
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              className="w-full"
              disabled={!login.trim() || !code.trim() || loginBusy}
            >
              {loginBusy ? "Entrando…" : "Entrar"}
            </Button>
            <p className="text-xs text-muted-foreground">
              Este espaço não marca consultas. Para agendar ou remarcar, fale
              com a recepção da clínica pelo{" "}
              <a
                href={PUBLIC_IDENTITY.whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-primary underline underline-offset-2"
                data-testid="area-familia-whatsapp"
              >
                WhatsApp {PUBLIC_IDENTITY.whatsappDisplay}
              </a>
              . Em emergência, ligue 192 (SAMU).
            </p>
            <a
              href="#/portal-familia"
              className="inline-flex min-h-10 items-center text-sm font-semibold text-primary underline-offset-2 hover:underline"
            >
              Voltar ao Portal da família
            </a>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="np-escola mx-auto max-w-3xl space-y-4 p-4">
      <SchoolSectionHeader kicker="Espaço da família" title="Área da família" />
      <Card>
        <CardContent className="space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {area?.clinicName ?? "Área da família"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void doLogout()}
            >
              Sair
            </Button>
          </div>
          {area && (
            <>
              <p className="text-sm">
                Consulta de {fmtDay(`${area.consultationDate}T12:00:00-03:00`)}{" "}
                · seu acesso vale até{" "}
                <strong>{fmtDay(area.accessExpiresAt)}</strong> (6 meses).
              </p>
              {area.remindersDue.length > 0 && (
                <p className="rounded-md bg-amber-50 p-2 text-sm dark:bg-amber-950">
                  Está chegando a data do retorno de 6 meses. Para marcar, fale
                  com a recepção pelo WhatsApp {area.receptionWhatsappDisplay}.
                  O agendamento é feito pela recepção; este espaço não marca
                  consultas.
                </p>
              )}
              <p className="text-xs text-muted-foreground">{area.notice}</p>
            </>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Contato com a clínica</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="max-h-80 space-y-2 overflow-y-auto">
            {messages.length === 0 && (
              <SchoolEmptyState
                title="Nenhuma mensagem ainda"
                text="Escreva abaixo se precisar falar com a clínica."
              />
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-md p-2 text-sm ${m.authorType === "family" ? "bg-muted" : m.authorType === "system" ? "bg-blue-50 dark:bg-blue-950" : "bg-emerald-50 dark:bg-emerald-950"}`}
              >
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {m.authorType === "family"
                    ? "Você"
                    : m.authorType === "system"
                      ? "Clínica (automático)"
                      : "Clínica"}{" "}
                  · {fmtDateTime(m.createdAt)}
                </p>
                <p className="whitespace-pre-wrap">{m.body}</p>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <Textarea
              aria-label="Mensagem para a clínica"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              rows={2}
              placeholder="Escreva sua mensagem para a clínica…"
              className="flex-1"
            />
            <Button
              type="button"
              disabled={!newMessage.trim() || messageBusy}
              onClick={() => void sendMessage()}
            >
              {messageBusy ? "Enviando…" : "Enviar"}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Este canal não é para urgências. Em emergência, ligue 192 (SAMU).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Diário entre consultas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span>Data</span>
              <Input
                type="date"
                value={diaryForm.entryDate}
                onChange={(e) =>
                  setDiaryForm({ ...diaryForm, entryDate: e.target.value })
                }
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Medicamento (como está na receita)</span>
              <Input
                value={diaryForm.medicationName}
                onChange={(e) =>
                  setDiaryForm({ ...diaryForm, medicationName: e.target.value })
                }
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Dose</span>
              <Input
                value={diaryForm.doseText}
                onChange={(e) =>
                  setDiaryForm({ ...diaryForm, doseText: e.target.value })
                }
                placeholder="Ex.: 1 comprimido"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Horário</span>
              <Input
                type="time"
                value={diaryForm.takenAt}
                onChange={(e) =>
                  setDiaryForm({ ...diaryForm, takenAt: e.target.value })
                }
              />
            </label>
            <label className="space-y-1 text-sm">
              <span>Tomou o medicamento?</span>
              <select
                className="w-full rounded-md border bg-background p-2"
                value={diaryForm.medicationTaken}
                onChange={(e) =>
                  setDiaryForm({
                    ...diaryForm,
                    medicationTaken: e.target.value,
                  })
                }
              >
                <option value="">Não informado</option>
                <option value="sim">Sim</option>
                <option value="nao">Não</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span>Como foi o sono</span>
            <Textarea
              value={diaryForm.sleepNotes}
              onChange={(e) =>
                setDiaryForm({ ...diaryForm, sleepNotes: e.target.value })
              }
              rows={2}
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Comportamento e episódios do dia</span>
            <Textarea
              value={diaryForm.behaviorNotes}
              onChange={(e) =>
                setDiaryForm({ ...diaryForm, behaviorNotes: e.target.value })
              }
              rows={2}
            />
          </label>
          <Button
            type="button"
            disabled={diaryBusy}
            onClick={() => void saveDiary()}
          >
            {diaryBusy ? "Salvando…" : "Salvar registro"}
          </Button>
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {diaryStatus}
          </p>
          <ul className="space-y-1 text-sm">
            {diary.map((d) => (
              <li key={d.id} className="rounded-md bg-muted/50 p-2">
                <strong>{fmtDay(`${d.entryDate}T12:00:00-03:00`)}</strong>
                {d.medicationName
                  ? ` · ${d.medicationName}${d.doseText ? ` ${d.doseText}` : ""}${d.takenAt ? ` às ${d.takenAt}` : ""} — ${d.medicationTaken ? "tomou" : d.medicationTaken === false ? "não tomou" : ""}`
                  : ""}
                {d.sleepNotes ? ` · Sono: ${d.sleepNotes}` : ""}
                {d.behaviorNotes ? ` · Comportamento: ${d.behaviorNotes}` : ""}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Enviar exames e relatório da escola
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Tipo de arquivo"
              className="rounded-md border bg-background p-2 text-sm"
              value={uploadKind}
              onChange={(e) =>
                setUploadKind(e.target.value as "exame" | "relatorio-escola")
              }
            >
              <option value="exame">Exame</option>
              <option value="relatorio-escola">
                Relatório da escola (FAROL)
              </option>
            </select>
            {/* Input visualmente oculto, mas focável: o label recebe o anel de
                foco e o envio funciona por teclado e leitor de tela. */}
            <label className="cursor-pointer rounded-md border px-3 py-2 text-sm focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
              {uploadBusy
                ? "Enviando…"
                : "Escolher arquivo (PDF, JPG ou PNG, até 1 MB; fotos são reduzidas)"}
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                className="sr-only"
                disabled={uploadBusy}
                onChange={(e) => void onUploadFile(e.currentTarget)}
              />
            </label>
          </div>
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {uploadStatus}
          </p>
          <ul className="space-y-1 text-sm">
            {uploads.map((u) => (
              <li key={u.id}>
                {u.kind === "relatorio-escola"
                  ? "Relatório da escola (FAROL)"
                  : "Exame"}{" "}
                — {u.fileName} · enviado em {fmtDateTime(u.createdAt)}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Questionários para responder em casa
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {forms.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum questionário atribuído no momento.
            </p>
          )}
          {forms.map((form) => (
            <p key={form.id} className="text-sm">
              Questionário <strong>{form.scaleId}</strong> —{" "}
              {form.status === "submitted"
                ? "respondido"
                : form.status === "pending"
                  ? `aguardando resposta até ${fmtDay(form.expiresAt)}`
                  : form.status}
            </p>
          ))}
          <p className="text-xs text-muted-foreground">
            Para responder, use o link pessoal que a clínica enviou (ele vale
            até a data mostrada). As respostas vão para o prontuário e são lidas
            pelo médico na consulta. Aqui não aparece nota nem resultado: quem
            interpreta é o médico, na consulta.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">
            Documentos liberados pelo médico
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {docs.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nenhum documento liberado no momento.
            </p>
          )}
          {docs.map((doc) => (
            <article
              key={doc.documentId}
              className="space-y-1 rounded-md border p-3"
            >
              <p className="text-sm font-semibold">{doc.titulo}</p>
              <p className="text-xs text-muted-foreground">
                Emitido em {fmtDay(doc.emitidoEm)}
              </p>
              <p className="whitespace-pre-wrap text-sm">{doc.texto}</p>
            </article>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Gráfico da criança</CardTitle>
        </CardHeader>
        <CardContent>
          {chart ? (
            <FamilyEvolutionChart chart={chart} />
          ) : chartState === "unavailable" ? (
            <p className="text-sm text-muted-foreground">
              Gráfico indisponível agora. Tente de novo mais tarde.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Carregando…</p>
          )}
          {chartNote && (
            <p className="mt-2 text-xs text-muted-foreground">{chartNote}</p>
          )}
        </CardContent>
      </Card>

      {newsEnabled && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Novidades em Neuropediatria
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {news.length === 0 && (
              <SchoolEmptyState
                title="Nenhuma novidade para mostrar agora"
                text="Quando houver conteúdo novo de Neuropediatria para a sua família, ele aparece aqui."
              />
            )}
            {news.map((item) => (
              <p key={item.id} className="text-sm">
                <a
                  className="underline"
                  href={String(item.url ?? "#")}
                  target="_blank"
                  rel="noreferrer"
                >
                  {item.titulo}
                </a>
              </p>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
