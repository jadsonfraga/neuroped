#!/usr/bin/env python3
"""Tradutor offline en->pt via Argos Translate (modelos abertos, gratuito).

Protocolo: lê um array JSON de textos no stdin e devolve um array JSON com
as traduções na mesma ordem (string vazia quando um item falha). Usado pelo
coletor fetch-novidades.mjs quando NOVIDADES_ARGOS=1 — pensado para a
GitHub Action diária, que instala o pacote e o modelo en->pt.

Instalação (na Action):
  pip install argostranslate
  python3 scripts/novidades/argos_setup.py
"""
import json
import sys


def main() -> int:
    try:
        textos = json.load(sys.stdin)
    except Exception:
        print("[]")
        return 0
    if not isinstance(textos, list):
        print("[]")
        return 0
    try:
        import argostranslate.translate as at

        linguas = at.get_installed_languages()
        origem = next((l for l in linguas if l.code == "en"), None)
        destino = next((l for l in linguas if l.code == "pt"), None)
        if origem is None or destino is None:
            print(json.dumps([""] * len(textos)))
            return 0
        traducao = origem.get_translation(destino)
        if traducao is None:
            print(json.dumps([""] * len(textos)))
            return 0
        saida = []
        for texto in textos:
            try:
                saida.append(traducao.translate(str(texto)) or "")
            except Exception:
                saida.append("")
        print(json.dumps(saida, ensure_ascii=False))
        return 0
    except Exception:
        print(json.dumps([""] * len(textos)))
        return 0


if __name__ == "__main__":
    sys.exit(main())
