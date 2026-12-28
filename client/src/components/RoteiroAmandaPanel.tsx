import { useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

/**
 * Roteiro da Amanda (v2) — guia de condução recolhível exibido no topo do
 * Filtro de Escalas. Nasce RECOLHIDO por padrão (a ferramenta vem primeiro;
 * Lote B da Missão Visual V2, item H2 da Régua V2) e abre inteiro por um
 * toque em "Mostrar roteiro", sem perder nenhuma seção. É material de
 * condução para a equipe: NÃO pontua, NÃO interpreta, NÃO diagnostica e não
 * toca na lógica, na polaridade nem nos resultados do Filtro.
 *
 * Portão de perfil DENTRO do componente (a rota /filtro também abre para
 * reader/visitor): visível apenas para os papéis que conduzem ferramentas
 * (admin | professional | operator, o padrão DIRECT_TEST_ROLES) e no modo
 * local da clínica. Família, criança e público nunca veem este painel.
 */
const ROTEIRO_ROLES = ["admin", "professional", "operator"] as const;

function Section({
  title,
  children,
  wide,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section className={wide ? "md:col-span-2" : undefined}>
      <h3 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-primary">
        {title}
      </h3>
      <div className="mt-1.5 space-y-1.5 text-[13px] leading-relaxed text-foreground/90">
        {children}
      </div>
    </section>
  );
}

function Item({ lead, children }: { lead?: string; children: ReactNode }) {
  return (
    <li>
      {lead ? <strong className="font-semibold">{lead} </strong> : null}
      {children}
    </li>
  );
}

export function RoteiroAmandaPanel() {
  const { user, accessMode } = useAuth();
  const [open, setOpen] = useState(false);

  const roleAllowed =
    user?.role !== undefined &&
    (ROTEIRO_ROLES as readonly string[]).includes(user.role);
  if (accessMode !== "local" && !roleAllowed) return null;

  return (
    <div
      data-testid="roteiro-amanda-panel"
      className="mb-4 rounded-[2rem] border border-primary/25 bg-gradient-to-b from-primary/[0.05] via-card/50 to-card/30 p-5 shadow-sm backdrop-blur sm:mb-5 sm:p-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-primary sm:text-[11px]">
            Guia fixo da assistente
          </p>
          <h2
            className="mt-0.5 text-xl leading-tight tracking-[-0.01em] text-foreground sm:text-2xl"
            style={{ fontFamily: "var(--font-display)", fontWeight: 600 }}
          >
            Roteiro da Amanda
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground sm:text-sm">
            Condução da consulta e do Filtro de Escalas: registro observacional
            para revisão médica. Não pontua, não interpreta, não diagnostica.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          data-testid="roteiro-amanda-toggle"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="shrink-0"
        >
          {open ? "Recolher" : "Mostrar roteiro"}
        </Button>
      </div>

      {open && (
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <Section title="Regra de bolso" wide>
            <p>
              Uma pergunta clínica · uma fonte que a esclareça · uma ferramenta,
              se o médico precisar · uma devolutiva objetiva. Conhecer todas as
              ferramentas não é usar todas com a mesma criança.
            </p>
          </Section>

          <Section title="Antes de começar (toda criança, toda vez)">
            <ul className="list-disc space-y-1.5 pl-5">
              <Item>
                Nome completo, data de nascimento, idade exata em meses;
                primeira consulta ou retorno.
              </Item>
              <Item lead="Acesso auditivo e visual confirmados:">
                aparelho auditivo, otites, triagem, óculos — antes de qualquer
                tarefa que dependa de ouvir ou ver instruções.
              </Item>
              <Item>
                Melhor forma de resposta: falar, apontar, tocar, escolher
                objeto, CAA.
              </Item>
              <Item>
                Registre adaptações e pausas. O adulto não sopra resposta.
              </Item>
              <Item>
                {
                  "Recusa, fadiga, dificuldade de acesso e falta de oportunidade são registros próprios — nunca viram “erro”."
                }
              </Item>
            </ul>
          </Section>

          <Section title="A rotina de 5 minutos">
            <ol className="list-decimal space-y-1.5 pl-5">
              <Item lead="Confirme a pessoa e o objetivo.">
                Quem traz a queixa; identificador divergente ou anexo sem
                vínculo claro: não associar antes de conferir.
              </Item>
              <Item lead="Pergunte o que muda o atendimento.">
                {
                  "“O que mais preocupa hoje? Desde quando? Uma situação recente em que isso atrapalhou?” Registre as palavras da família e onde acontece: casa, escola, ambos, não informado."
                }
              </Item>
              <Item lead="Determine o caminho.">
                Primeira consulta: histórico breve, desenvolvimento,
                audição/visão, documentos, um exemplo por contexto. Retorno: o
                que mudou, benefício funcional, uso real da medicação,
                tolerabilidade. Comparar com a última consulta dela — nunca com
                outra criança.
              </Item>
              <Item lead="Selecione, não aplique bateria.">
                Protocolo do médico: abra pelo perfil autorizado e confira
                idade, objetivo e modo de resposta. Decisão por escala: prepare
                os dados para o médico selecionar aqui no Filtro. Sem
                autorização: coleta administrativa e pare ali.
              </Item>
              <Item lead="Entregue a síntese.">
                Queixa em uma frase / dois exemplos / fontes e datas / documento
                ausente / tarefa feita ou motivo de não aplicação / pergunta ao
                médico.
              </Item>
            </ol>
          </Section>

          <Section title="Onde você está na jornada" wide>
            <p>
              Criança: 90 min. Você: 60 min em dois blocos de 30 —{" "}
              <strong className="font-semibold">Fase Pré</strong> (fora da sala)
              e <strong className="font-semibold">Fase Sala</strong> (em
              paralelo ao médico com os pais). O médico fecha os últimos 30 min
              com criança e pais; nesse fechamento, você inicia a Fase Pré da
              próxima criança. Amanda 60 está no ar como piloto ligado por ordem
              do médico: conduza, registre, não interprete.
            </p>
          </Section>

          <Section title="Escolha pela idade (primeiro passo)">
            <ul className="list-disc space-y-1.5 pl-5">
              <Item lead="0–23 meses:">
                família, caderneta, desenvolvimento, alimentação, observação
                presencial com o cuidador. Tela é guia do adulto, nunca tarefa
                do bebê. Idade corrigida só conforme orientação médica.
              </Item>
              <Item lead="24–35 meses:">
                comunicação espontânea, gestos, resposta ao nome, brincar em
                contextos diferentes; audição e perda de habilidades. Uma
                tarefa: EON, DIRECT-5, Amanda clássica ou observação com
                objetos.
              </Item>
              <Item lead="36–71 meses:">
                exemplo de linguagem, interação, regulação ou coordenação que
                interfira na rotina. EON/DIRECT-5 até 71 meses; Superpowers ou
                Reconhecimento Visual conforme o objetivo. Não forçar leitura
                não ensinada.
              </Item>
              <Item lead="6–8 anos:">
                o que faz sozinha, com ajuda e com instrução compreendida.
                Separar atenção de decodificação, compreensão e sono.
              </Item>
              <Item lead="9–12 anos:">
                ouvir criança e adulto; exemplo de casa e de escola; o que muda
                com estrutura e apoio.
              </Item>
              <Item lead="13–17 anos:">
                ouvir também o adolescente, com privacidade. Escola, rotina,
                sono, impacto, segurança. Nada de versão infantil fora da
                faixa; autorrelato não é substituído pela opinião dos pais.
              </Item>
              <Item lead="18–19 anos:">
                confirmar vínculo, objetivos e autorização antes de colher dados
                com familiar. Só ferramentas habilitadas para a faixa.
              </Item>
            </ul>
          </Section>

          <Section title="Escolha pela queixa (caminho curto)">
            <ul className="list-disc space-y-1.5 pl-5">
              <Item lead="Fala/comunicação:">
                o que entende e usa espontaneamente; como pede ajuda e
                compartilha interesse; audição confirmada. Diferenciar apontar,
                reconhecer e nomear. CAA como apoio — fala oral não é condição
                de participação.{" "}
                <strong className="font-semibold">
                  Perda de habilidades: avisar o médico sem esperar tarefa.
                </strong>
              </Item>
              <Item lead="Atenção/inquietação:">
                dois exemplos, um por ambiente, e um sem demanda de leitura.
                Duração, consequência, sono, instrução compreendida ou não.
                Tarefa curta não confirma nem afasta TDAH.
              </Item>
              <Item lead="Alfabetização/matemática:">
                série, o que já foi ensinado, amostras datadas, tipo de ajuda.
                Separar ler sílabas, ler palavras novas e entender textos.
                Prática (Do som à leitura) é separada de observação — não
                treinar itens.
              </Item>
              <Item lead="Interação/rigidez/sensorial:">
                iniciativas espontâneas, trocas, transições, gatilhos,
                acomodações que ajudam. OBSERVA-TEA/Pragmática são escolhas
                clínicas do médico, não atalhos.
              </Item>
              <Item lead="Irritabilidade/ansiedade/sono:">
                antes–durante–depois, duração, contexto. Sono: horários,
                despertares, repercussão diurna; ronco e pausas vão ao médico.
                No Filtro, um instrumento por função — nunca vários da mesma
                função.
              </Item>
              <Item lead="Motor/crises/cefaleia:">
                descrever o espontâneo, sem testar tônus/reflexos nem provocar
                movimentos. Episódios: início, duração, padrão, recuperação,
                frequência. Dado urgente vai primeiro à equipe clínica.
              </Item>
              <Item lead="Retorno de medicação:">
                nome, concentração, dose, unidade, horário e uso real conforme
                a fonte; benefício concreto e efeitos. Campo vazio não é “sem
                efeito”. Divergência: “conferir prescrição original” — sem
                converter unidades nem sugerir ajuste.
              </Item>
            </ul>
          </Section>

          <Section title="Alertas (fora da fila, sempre)" wide>
            <p>
              Crise convulsiva em curso, falta de ar importante, alteração de
              consciência ou risco imediato:{" "}
              <strong className="font-semibold">não iniciar escala</strong> —
              protocolo de urgência da clínica e SAMU 192 quando indicado.
              Perda recente de habilidades, risco de autoagressão ou violência,
              piora relevante: avisar o médico prioritariamente.
            </p>
          </Section>

          <Section title="Fechamento de cada tarefa (um status só)">
            <p>
              Não indicada · não disponível no perfil/versão · não ofertada · ofertada sem registro · apresentada sem desfecho · recusa · sem oportunidade (motivo) · incompleta (motivo) · concluída, pendente de revisão médica.
            </p>
            <p>
              Referencie versão e origem. Nunca complete lacuna de fonte como
              fato.
            </p>
          </Section>

          <Section title="Limites (não negociáveis)">
            <p>
              Assistente prepara, registra a fonte e conduz só tarefas
              autorizadas e treinadas. Médico indica, interpreta, conclui,
              prescreve, assina e libera. Nem pontuação nem preferência de tela
              vira diagnóstico. BoaConsulta é a fonte oficial da agenda; o app
              não confirma reserva nova. Convites de escala (Q-CHAT-10, PSC-17,
              ARI e outros): conferir idade exata, versão, respondente, vínculo
              e liberação médica antes de qualquer envio — nunca duplicar
              instrumentos.
            </p>
          </Section>
        </div>
      )}
    </div>
  );
}
