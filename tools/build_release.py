"""Build a deterministic manual or Marketplace ZIP from the committed integration."""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = "custom_components/light_manager/"
# Admit installation files only. Fail on a newly tracked file until someone reviews it.
INSTALL_FILE = re.compile(
    r"[a-z_]+\.py|manifest\.json|strings\.json|services\.yaml|translations/[a-zA-Z-]+\.json"
    r"|frontend/light-manager-(?:cards|panel)\.js|frontend/chunks/[\w-]+\.js"
    r"|licenses/[\w-]+\.txt|brand/icon(?:@2x)?\.png"
)
REQUIRED = {
    "__init__.py", "manifest.json", "services.yaml", "strings.json", "translations/en.json",
    "frontend/light-manager-panel.js", "frontend/light-manager-cards.js",
    "licenses/Light-Manager.txt", "licenses/Lit.txt", "licenses/Material-Design-Icons.txt",
    "brand/icon.png", "brand/icon@2x.png",
}


def git(*args: str) -> bytes:
    return subprocess.check_output(["git", *args], cwd=ROOT)


def committed_files(commit: str) -> dict[str, bytes]:
    files = {}
    for entry in git("ls-tree", "-rz", commit, "--", COMPONENT).split(b"\0"):
        if not entry:
            continue
        meta, name = entry.decode().split("\t", 1)
        mode, kind, oid = meta.split()
        if (mode != "100644" or kind != "blob" or not name.startswith(COMPONENT)
                or not INSTALL_FILE.fullmatch(name[len(COMPONENT):])):
            raise ValueError(f"Review unexpected installation file: {name}")
        files[name] = git("cat-file", "blob", oid)
    missing = {COMPONENT + f for f in REQUIRED} - files.keys()
    if missing:
        raise ValueError(f"Missing files: {sorted(missing)}")
    if files[COMPONENT + "licenses/Light-Manager.txt"] != git("show", f"{commit}:LICENSE"):
        raise ValueError("Bundled MIT notice differs from LICENSE")
    for name, body in files.items():
        if name.endswith(".js"):
            for ref in re.findall(r'["\'](\./[\w/-]+\.js)["\']', body.decode()):
                target = name.rsplit("/", 1)[0] + "/" + ref[2:]
                if target not in files:
                    raise ValueError(f"Missing script: {target}")
    return files


def build(output: Path, *, marketplace: bool = False) -> Path:
    commit = git("rev-parse", "HEAD").decode().strip()
    files = committed_files(commit)
    version = json.loads(files[COMPONENT + "manifest.json"])["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Expected a stable three-part version")
    output.mkdir(parents=True, exist_ok=True)
    if marketplace:
        # Marketplace extracts straight into custom_components/light_manager/.
        files = {name.removeprefix(COMPONENT): data for name, data in files.items()}
        path = output / "light_manager.zip"
    else:
        path = output / f"light-manager-{version}.zip"
    # Fixed timestamps and stored entries give identical bytes across zlib versions.
    with ZipFile(path, "w") as archive:
        for name, content in sorted(files.items()):
            info = ZipInfo(name)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content)
    with ZipFile(path) as archive:
        if archive.testzip() or {n: archive.read(n) for n in archive.namelist()} != files:
            raise ValueError("Package verification failed")
    print(f"{commit}  {len(files)} files")
    checksum = f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.name}"
    if marketplace:
        path.with_suffix(".zip.sha256").write_text(checksum + "\n", encoding="ascii", newline="\n")
    print(checksum)
    return path


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist")
    parser.add_argument("--marketplace", action="store_true",
                        help="Put manifest.json at the ZIP root and write a SHA-256 file.")
    args = parser.parse_args()
    build(args.output, marketplace=args.marketplace)
