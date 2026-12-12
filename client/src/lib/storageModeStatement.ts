import { resolveAuthMode, type AuthMode } from "./authCapabilityPolicy";

/**
 * Fonte única do texto sobre onde os dados ficam (dossiê 11/12/2026, P0 item 2).
 *
 * Antes, /qualidade dizia "apenas no dispositivo (localStorage)" e "PIN master"
 * enquanto a produção roda em modo remoto (login profissional + backend da
 * clínica). Toda tela que explica armazenamento lê daqui, e o texto segue o
 * modo realmente ativo neste build (o mesmo `resolveAuthMode` do login).
 */
export interface StorageStatement {
  mode: AuthMode;
  /** Título curto do princípio. */
  title: string;
  /** Onde ficam os dados clínicos e os registros feitos sem login. */
  storage: string;
  /** Como o acesso à área clínica é controlado. */
  access: string;
  /** Orientação de backup coerente com o modo. */
  backup: string;
}

const STATEMENTS: Record<AuthMode, StorageStatement> = {
  remote: {
    mode: "remote",
    title: "Dados clínicos no servidor da clínica",
    storage:
      "Na área profissional, pacientes, avaliações e documentos ficam no servidor da clínica e não são gravados neste navegador. Ferramentas usadas sem login, como CAA e diários, guardam o que você registra só neste aparelho.",
    access:
      "A área clínica exige login profissional com e-mail e senha. Sem sessão válida, o conteúdo clínico não é exibido.",
    backup:
      "Os registros clínicos ficam no servidor da clínica. O que foi feito sem login fica só neste aparelho: exporte antes de trocar de aparelho ou limpar o navegador.",
  },
  local: {
    mode: "local",
    title: "Armazenamento local nesta instalação",
    storage:
      "Esta instalação está em modo local: pacientes, diários e registros ficam apenas neste navegador e nada é enviado a servidores sem ação explícita do profissional.",
    access:
      "O acesso à área clínica é controlado pelo PIN provisionado nesta instalação local.",
    backup:
      "Como os dados são locais, use a exportação de backup antes de trocar de aparelho, limpar o navegador ou reinstalar o aplicativo.",
  },
  auto: {
    mode: "auto",
    title: "Onde os dados ficam depende do acesso",
    storage:
      "Com login profissional, os registros clínicos ficam no servidor da clínica. Sem servidor configurado, a instalação funciona em modo local e os dados ficam só neste navegador.",
    access:
      "A área clínica exige login profissional quando o servidor está disponível, ou o PIN da instalação local quando não está.",
    backup:
      "No modo local, exporte um backup antes de trocar de aparelho ou limpar o navegador. Com login, os registros clínicos ficam no servidor da clínica.",
  },
};

export function storageStatementFor(mode: AuthMode): StorageStatement {
  return STATEMENTS[mode];
}

/** Modo deste build — o mesmo critério usado pelo login (produção = remoto). */
export function activeStorageMode(): AuthMode {
  const env = (import.meta as { env?: Record<string, unknown> }).env;
  return resolveAuthMode(env?.VITE_AUTH_MODE, env?.PROD === true);
}

export function activeStorageStatement(): StorageStatement {
  return storageStatementFor(activeStorageMode());
}

/** Texto de acordo com a capacidade de autenticação efetivamente observada. */
export function storageStatementForAccessMode(mode: "checking" | "remote" | "local"): StorageStatement {
  if (mode === "checking") {
    return {
      mode: "auto",
      title: "Verificando armazenamento",
      storage: "Aguarde a verificação do modo de acesso antes de registrar dados clínicos.",
      access: "O modo de autenticação está sendo verificado.",
      backup: "As orientações de exportação dependem do modo de acesso confirmado.",
    };
  }
  return storageStatementFor(mode);
}
