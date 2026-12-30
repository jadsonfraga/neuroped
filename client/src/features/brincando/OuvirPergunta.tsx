import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { escolherVozLocal, textoParaOuvir } from "@/features/brincando/ouvir";

/**
 * Botão "Ouvir a pergunta". Só aparece quando o aparelho tem voz local em
 * português; a fala acontece no próprio aparelho e nada é guardado nem enviado.
 */
export function OuvirPergunta({ pergunta, opcoes }: { pergunta: string; opcoes?: readonly string[] }) {
  const [voz, setVoz] = useState<SpeechSynthesisVoice | null>(null);
  const [falando, setFalando] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const carregar = () => setVoz(escolherVozLocal(synth.getVoices()));
    carregar();
    synth.addEventListener?.("voiceschanged", carregar);
    return () => {
      synth.removeEventListener?.("voiceschanged", carregar);
      synth.cancel();
    };
  }, []);

  // Pergunta nova interrompe a leitura da anterior.
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setFalando(false);
  }, [pergunta]);

  if (!voz) return null;

  const ouvir = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const fala = new SpeechSynthesisUtterance(textoParaOuvir(pergunta, opcoes));
    fala.voice = voz;
    fala.lang = voz.lang;
    fala.rate = 0.85;
    fala.onend = () => setFalando(false);
    fala.onerror = () => setFalando(false);
    setFalando(true);
    synth.speak(fala);
  };

  return (
    <button
      type="button"
      onClick={ouvir}
      data-testid="brincando-ouvir"
      aria-label={`Ouvir a pergunta: ${pergunta}`}
      className="mx-auto mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl border-[3px] border-[var(--kids-ink)] bg-white px-4 py-2 text-sm font-extrabold shadow-[3px_3px_0_var(--kids-ink)] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2"
    >
      <Volume2 className="h-5 w-5" aria-hidden="true" />
      {falando ? "Ouvindo…" : "Ouvir a pergunta"}
    </button>
  );
}
