"""Gera os áudios MP3 de todos os temas em public/audio/<tema>/<item>.mp3.

Uso:
  pip install edge-tts
  python scripts/gerar-audios.py
  python scripts/gerar-audios.py --theme clubes
  python scripts/gerar-audios.py --force --voice pt-BR-AntonioNeural
"""

from __future__ import annotations

import argparse
import asyncio
import re
import sys
import unicodedata
from pathlib import Path

try:
    import edge_tts
except ImportError:
    print("Instale o edge-tts antes: pip install edge-tts")
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
THEMES_FILE = ROOT / "src" / "modes" / "themes" / "themes.ts"
OUT_DIR = ROOT / "public" / "audio"

DEFAULT_VOICE = "pt-BR-FranciscaNeural"
CONCURRENCY = 5
RETRIES = 3


def slugify(text: str) -> str:
    normalized = unicodedata.normalize("NFD", text)
    no_accents = "".join(c for c in normalized if unicodedata.category(c) != "Mn")
    no_quotes = re.sub(r"['’]", "", no_accents).lower()
    dashed = re.sub(r"[^a-z0-9]+", "-", no_quotes)
    return dashed.strip("-")


def parse_themes_ts(path: Path) -> tuple[dict[str, str], list[tuple[str, list[str]]]]:
    content = path.read_text(encoding="utf-8")

    overrides: dict[str, str] = {}
    ov_match = re.search(
        r"const SPEECH_OVERRIDES[^=]*=\s*\{(.*?)\};", content, flags=re.S
    )
    if ov_match:
        for k, v in re.findall(r'"([^"]+)"\s*:\s*"([^"]+)"', ov_match.group(1)):
            overrides[k] = v

    theme_pattern = re.compile(
        r'id:\s*"([a-z0-9-]+)".*?rawItems:\s*\[(.*?)\]',
        flags=re.S,
    )
    themes: list[tuple[str, list[str]]] = []
    for theme_id, items_block in theme_pattern.findall(content):
        labels = re.findall(r'"([^"]+)"', items_block)
        themes.append((theme_id, labels))

    return overrides, themes


async def synth_one(
    sem: asyncio.Semaphore,
    voice: str,
    text: str,
    target: Path,
    force: bool,
    index: int,
    total: int,
) -> tuple[bool, str]:
    if not force and target.exists() and target.stat().st_size > 512:
        return True, f"[{index:03d}/{total}] SKIP {target.relative_to(ROOT)}"

    target.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = target.with_suffix(".mp3.tmp")

    async with sem:
        for attempt in range(1, RETRIES + 1):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice)
                await comm.save(str(tmp_path))
                if tmp_path.exists() and tmp_path.stat().st_size > 256:
                    tmp_path.replace(target)
                    return True, f"[{index:03d}/{total}] OK   {target.relative_to(ROOT)}"
                raise RuntimeError("arquivo vazio")
            except Exception as exc:
                if tmp_path.exists():
                    tmp_path.unlink(missing_ok=True)
                if attempt < RETRIES:
                    await asyncio.sleep(1.2 * attempt)
                else:
                    return (
                        False,
                        f"[{index:03d}/{total}] ERRO {target.relative_to(ROOT)} ({exc})",
                    )

    return False, f"[{index:03d}/{total}] ERRO {target.relative_to(ROOT)}"


async def main() -> None:
    parser = argparse.ArgumentParser(description="Gerador de MP3 dos temas do Desfala")
    parser.add_argument("--theme", help="Gera apenas um tema (ex.: clubes)")
    parser.add_argument(
        "--voice",
        default=DEFAULT_VOICE,
        help=f"Voz neural pt-BR (padrão: {DEFAULT_VOICE})",
    )
    parser.add_argument(
        "--force", action="store_true", help="Regera arquivos que já existem"
    )
    args = parser.parse_args()

    if not THEMES_FILE.exists():
        print(f"Arquivo não encontrado: {THEMES_FILE}")
        sys.exit(1)

    overrides, themes = parse_themes_ts(THEMES_FILE)
    if args.theme:
        themes = [t for t in themes if t[0] == args.theme]
        if not themes:
            print(f"Tema '{args.theme}' não encontrado.")
            sys.exit(1)

    jobs: list[tuple[str, Path]] = []
    for theme_id, labels in themes:
        for label in labels:
            slug = slugify(label)
            speech = overrides.get(label, label)
            target = OUT_DIR / theme_id / f"{slug}.mp3"
            jobs.append((speech, target))

    total = len(jobs)
    print(f"Gerando {total} áudios com a voz {args.voice}...")
    sem = asyncio.Semaphore(CONCURRENCY)

    tasks = [
        synth_one(sem, args.voice, speech, target, args.force, i, total)
        for i, (speech, target) in enumerate(jobs, start=1)
    ]

    failures = 0
    for coro in asyncio.as_completed(tasks):
        ok, line = await coro
        print(line)
        if not ok:
            failures += 1

    if failures:
        print(f"\nConcluído com {failures} erro(s). Rode de novo para retentar só os faltantes.")
        sys.exit(1)
    print(f"\nPronto! Todos os {total} áudios estão em public/audio/.")


if __name__ == "__main__":
    asyncio.run(main())
