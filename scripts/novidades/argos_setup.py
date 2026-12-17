#!/usr/bin/env python3
"""Baixa e instala o modelo Argos Translate en->pt (uma vez, com cache na CI).

Uso: python3 scripts/novidades/argos_setup.py
Sai com código 0 também quando o modelo já está instalado.
"""
import sys


def main() -> int:
    import argostranslate.package as pkg
    import argostranslate.translate as at

    instaladas = {(l.code) for l in at.get_installed_languages()}
    if "en" in instaladas and "pt" in instaladas:
        print("Modelo en->pt já instalado.")
        return 0
    pkg.update_package_index()
    disponiveis = pkg.get_available_packages()
    alvo = next(
        (p for p in disponiveis if p.from_code == "en" and p.to_code == "pt"),
        None,
    )
    if alvo is None:
        print("Modelo en->pt não encontrado no índice do Argos.", file=sys.stderr)
        return 1
    caminho = alvo.download()
    pkg.install_from_path(caminho)
    print("Modelo en->pt instalado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
