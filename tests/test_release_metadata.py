"""Check the release tree, including files outside the installed integration."""

import json
from pathlib import Path
import re
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = ROOT / "custom_components" / "light_manager"


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def test_release_links_and_version():
    manifest = json.loads(read(COMPONENT / "manifest.json"))
    version = manifest["version"]
    assert manifest["domain"] == COMPONENT.name
    assert manifest["issue_tracker"] == manifest["documentation"] + "/issues"
    assert manifest["documentation"] + "#light-manager-cards" in read(ROOT / "frontend/src/cards/cards.ts")
    assert version == json.loads(read(ROOT / "frontend/package.json"))["version"]
    assert f"## {version} " in read(ROOT / "CHANGELOG.md")
    assert f"Last updated for {version}" in read(ROOT / "docs/ARCHITECTURE.md")


def test_architecture_sources_agree():
    docs = ROOT / "docs"
    guide = read(docs / "ARCHITECTURE.md")
    embedded = guide.split("```mermaid\n", 1)[1].split("```", 1)[0]
    assert embedded.strip() == read(docs / "architecture.mmd").strip()
    rendered = "".join(ElementTree.parse(docs / "architecture.svg").getroot().itertext())
    modules = [*COMPONENT.glob("*.py"), *(ROOT / "frontend/src").rglob("*.ts")]
    for module in modules:
        assert module.name in guide
        assert module.name in rendered, f"Missing diagram label for {module.name}"


def test_documentation_files_exist():
    for doc in [*ROOT.glob("*.md"), *(ROOT / "docs").glob("*.md")]:
        for link in re.findall(r'(?:\]\(|<img src=")([^"\s)]+)', read(doc)):
            if link.startswith(("https://", "#")):
                continue
            path = (doc.parent / link.split("#")[0]).resolve()
            assert path.is_relative_to(ROOT) and path.is_file(), (doc.name, link)


def test_installation_files_and_notices():
    import struct

    manifest = json.loads(read(COMPONENT / "manifest.json"))
    assert all(manifest.get(key) for key in ("domain", "documentation", "issue_tracker", "codeowners", "name", "version"))
    assert read(COMPONENT / "licenses/Light-Manager.txt") == read(ROOT / "LICENSE")
    for filename in ("Lit.txt", "Material-Design-Icons.txt"):
        assert (COMPONENT / "licenses" / filename).stat().st_size > 1000
    for name, size in (("icon.png", 256), ("icon@2x.png", 512)):
        png = (COMPONENT / "brand" / name).read_bytes()
        assert png.startswith(b"\x89PNG\r\n\x1a\n")
        assert struct.unpack(">II", png[16:24]) == (size, size)
    assert json.loads(read(ROOT / "hacs.json"))["homeassistant"] == "2025.1.0"
    lock = json.loads(read(ROOT / "frontend/package-lock.json"))
    assert lock["version"] == lock["packages"][""]["version"] == manifest["version"]


def test_marketplace_package(tmp_path):
    """Marketplace unpacks inside the domain folder, manual installs retain the path."""
    import hashlib
    from zipfile import ZipFile

    from tools.build_release import COMPONENT as prefix, build

    manual = build(tmp_path)
    package = build(tmp_path, marketplace=True)
    assert package.name == "light_manager.zip"
    with ZipFile(manual) as source, ZipFile(package) as archive:
        assert "manifest.json" in archive.namelist()
        assert all(name.startswith(prefix) for name in source.namelist())
        assert len(archive.namelist()) == len(source.namelist())
        for name in source.namelist():
            assert archive.read(name.removeprefix(prefix)) == source.read(name)
    checksum = hashlib.sha256(package.read_bytes()).hexdigest()
    assert package.with_suffix(".zip.sha256").read_text() == f"{checksum}  {package.name}\n"
    assert build(tmp_path / "again", marketplace=True).read_bytes() == package.read_bytes()
