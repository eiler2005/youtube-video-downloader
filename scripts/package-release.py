"""Build a reproducible unpacked-extension ZIP and its checksum."""
from hashlib import sha256
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
extension = root / "extension"
manifest = json.loads((extension / "manifest.json").read_text())
version = manifest["version"]
if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
    raise ValueError(f"Unexpected release version: {version}")

paths = [
    "manifest.json", "popup.html", "job.html", "styles.css", "sabr-session.js",
    "download-time.mjs", "formats.mjs", "i18n.mjs", "job.mjs", "media.mjs",
    "mux.mjs", "popup.mjs", "sabr.mjs", "scratch.mjs",
    *manifest["icons"].values(),
    "vendor/googlevideo.min.mjs", "vendor/mediabunny.min.mjs",
    "vendor/LICENSE-bufbuild", "vendor/LICENSE-googlevideo", "vendor/LICENSE-mediabunny",
]
entries = {name: extension / name for name in paths}
entries.update({name: root / name for name in ("LICENSE", "THIRD_PARTY_NOTICES.md")})

output = root / "dist"
output.mkdir(exist_ok=True)
archive = output / "media-saver-chrome.zip"
with ZipFile(archive, "w") as package:
    for name, path in sorted(entries.items()):
        entry = ZipInfo(name)
        entry.external_attr = 0o100644 << 16
        package.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)

digest = sha256(archive.read_bytes()).hexdigest()
(output / "SHA256SUMS.txt").write_text(f"{digest}  {archive.name}\n")
print(archive)
