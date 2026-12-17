import argparse
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload

SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]


def safe_name(value):
    value = re.sub(r"[^A-Za-z0-9._-]+", "_", value).strip("._")
    return value or "modelo"


def drive_service(secret):
    if not secret:
        raise RuntimeError("O secret GOOGLE_SERVICE_ACCOUNT_JSON não foi informado")
    try:
        info = json.loads(secret)
    except json.JSONDecodeError as exc:
        raise RuntimeError("GOOGLE_SERVICE_ACCOUNT_JSON não contém JSON válido") from exc
    credentials = service_account.Credentials.from_service_account_info(info, scopes=SCOPES)
    return build("drive", "v3", credentials=credentials, cache_discovery=False)


def list_children(service, folder_id):
    token = None
    while True:
        response = service.files().list(
            q=f"'{folder_id}' in parents and trashed = false",
            fields="nextPageToken, files(id,name,mimeType,size)",
            pageSize=1000,
            pageToken=token,
            orderBy="name",
        ).execute()
        yield from response.get("files", [])
        token = response.get("nextPageToken")
        if not token:
            return


def walk(service, folder_id, prefix=""):
    for item in list_children(service, folder_id):
        relative = f"{prefix}/{item['name']}" if prefix else item["name"]
        if item["mimeType"] == "application/vnd.google-apps.folder":
            yield from walk(service, item["id"], relative)
        else:
            yield item, relative


def download(service, item, destination):
    request = service.files().get_media(fileId=item["id"])
    with open(destination, "wb") as handle:
        downloader = MediaIoBaseDownload(handle, request, chunksize=8 * 1024 * 1024)
        done = False
        while not done:
            _, done = downloader.next_chunk()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--folder-id", required=True)
    parser.add_argument("--service-account-json", required=True)
    parser.add_argument("--blender-script", required=True)
    parser.add_argument("--output-dir", required=True)
    args = parser.parse_args()

    output = Path(args.output_dir).resolve()
    output.mkdir(parents=True, exist_ok=True)
    service = drive_service(args.service_account_json)

    with tempfile.TemporaryDirectory(prefix="drive-blends-") as temp:
        temp_path = Path(temp)
        files = list(walk(service, args.folder_id))
        archives = [(item, path) for item, path in files if path.lower().endswith(".zip")]
        print(f"Encontrados {len(archives)} ZIP(s) no Drive")
        if not archives:
            raise RuntimeError("Nenhum ZIP foi encontrado na pasta do Drive")

        blend_files = []
        for item, relative in archives:
            zip_path = temp_path / safe_name(relative.replace("/", "__"))
            print(f"Baixando {relative}")
            download(service, item, zip_path)
            extract_dir = temp_path / safe_name(Path(relative).stem)
            extract_dir.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(zip_path) as archive:
                archive.extractall(extract_dir)
            blend_files.extend(extract_dir.rglob("*.blend"))
            blend_files.extend(extract_dir.rglob("*.BLEND"))

        print(f"Encontrados {len(blend_files)} arquivo(s) .blend")
        if not blend_files:
            raise RuntimeError("Os ZIPs não contêm arquivos .blend")

        converted = 0
        failures = []
        for blend in sorted(set(blend_files)):
            base = safe_name(blend.stem) + "_JOGO.glb"
            target = output / base
            if target.exists():
                target = output / f"{safe_name(blend.parent.name)}_{base}"
            command = [
                "blender", "-b", "--python", args.blender_script,
                "--", str(blend), str(target),
            ]
            print(f"Convertendo {blend.name} -> {target.name}")
            result = subprocess.run(command, text=True, capture_output=True)
            print(result.stdout[-4000:])
            if result.returncode == 0 and target.exists():
                converted += 1
            else:
                failures.append(str(blend))
                print(result.stderr[-4000:])

        print(f"Conversões concluídas: {converted}/{len(blend_files)}")
        if failures:
            print("Falhas:")
            print("\n".join(failures))
            raise RuntimeError(f"{len(failures)} arquivo(s) falharam")


if __name__ == "__main__":
    main()
