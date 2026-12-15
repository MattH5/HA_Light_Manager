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
