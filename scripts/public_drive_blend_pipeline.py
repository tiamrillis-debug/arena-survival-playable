import argparse
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path


def safe_name(value):
    value = re.sub(r"[^A-Za-z0-9._-]+", "_", value).strip("._")
    return value or "modelo"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", required=True)
    parser.add_argument("--blender-script", required=True)
    parser.add_argument("--output-dir", required=True)
    args = parser.parse_args()

    source = Path(args.input_dir).resolve()
    output = Path(args.output_dir).resolve()
    output.mkdir(parents=True, exist_ok=True)
    if not source.exists():
        raise RuntimeError(f"Pasta de entrada não encontrada: {source}")

    with tempfile.TemporaryDirectory(prefix="public-drive-blends-") as temp:
        temp_path = Path(temp)
        blend_files = []
        archives = list(source.rglob("*.zip")) + list(source.rglob("*.ZIP"))
        print(f"Encontrados {len(archives)} ZIP(s) baixados do Drive")
        for archive in archives:
            extract_dir = temp_path / safe_name(archive.stem)
            extract_dir.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(archive) as handle:
                handle.extractall(extract_dir)
            blend_files.extend(extract_dir.rglob("*.blend"))
            blend_files.extend(extract_dir.rglob("*.BLEND"))

        blend_files.extend(source.rglob("*.blend"))
        blend_files.extend(source.rglob("*.BLEND"))
        blend_files = sorted(set(blend_files))
        print(f"Encontrados {len(blend_files)} arquivo(s) .blend")
        if not blend_files:
            raise RuntimeError("Nenhum arquivo .blend foi encontrado")

        failures = []
        for blend in blend_files:
            target = output / f"{safe_name(blend.stem)}_JOGO.glb"
            if target.exists():
                target = output / f"{safe_name(blend.parent.name)}_{safe_name(blend.stem)}_JOGO.glb"
            command = ["blender", "-b", "--python", args.blender_script, "--", str(blend), str(target)]
            print(f"Convertendo {blend.name} -> {target.name}")
            result = subprocess.run(command, text=True, capture_output=True)
            print(result.stdout[-3000:])
            if result.returncode != 0 or not target.exists():
                failures.append(str(blend))
                print(result.stderr[-3000:])

        converted = len(list(output.glob("*.glb")))
        print(f"Conversões concluídas: {converted}/{len(blend_files)}")
        if failures:
            print("Falhas:")
            print("\n".join(failures))
            (output / "FALHAS_CONVERSAO.txt").write_text(
                "Arquivos que não puderam ser convertidos nesta execução:\n"
                + "\n".join(failures)
                + "\n",
                encoding="utf-8",
            )
            print(f"Aviso: {len(failures)} arquivo(s) ficaram pendentes; os GLBs válidos serão preservados.")


if __name__ == "__main__":
    main()
