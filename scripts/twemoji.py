"""Package the official Twemoji SVGs without an online dependency."""
import gzip
import hashlib
import json
import re
import tarfile
import xml.etree.ElementTree as ET
from pathlib import Path

# https://codeload.github.com/jdecked/twemoji/tar.gz/refs/tags/v17.0.3
archive = Path(".test/twemoji.tgz")
assert hashlib.sha256(archive.read_bytes()).hexdigest() == "a0855654b633045ae2337537e77f1bb4361162f7fcd910e613eaab1d6d9c5fca"
icons = {}
with tarfile.open(archive) as source:
    license = source.extractfile("twemoji-17.0.3/LICENSE-GRAPHICS").read()
    for file in source:
        if "/assets/svg/" not in file.name or not file.name.endswith(".svg"):
            continue
        key = Path(file.name).stem
        ET.register_namespace("", "http://www.w3.org/2000/svg")
        svg = ET.fromstring(source.extractfile(file).read())
        body = "".join(ET.tostring(el, encoding="unicode") for el in svg)
        body = body.replace(' xmlns="http://www.w3.org/2000/svg"', "")
        body = re.sub(r'(id="|url\(#)', r'\1tw-' + key + '-', body)
        if svg.attrib["viewBox"] != "0 0 36 36":
            body = '<g transform="translate(0 5.39)">' + body + '</g>'
        icons[key] = body

assert len(icons) == 4009
assets = Path("assets")
data = json.dumps(icons, sort_keys=True, separators=(",", ":")).encode()
Path(".test/twemoji.json.gz").write_bytes(gzip.compress(data, mtime=0))
(assets / "Twemoji-LICENSE.txt").write_bytes(
    b"Twemoji v17.0.3 graphics by Twitter, Inc and other contributors, CC BY 4.0.\n"
    b"https://github.com/jdecked/twemoji/tree/v17.0.3\n"
    b"SVGs rasterized to transparent sprites for offline rendering.\n\n" + re.sub(rb"[ \t]+(?=\n)", b"", license))
(assets / "Twemoji-parser-LICENSE.txt").write_bytes(Path("node_modules/@twemoji/parser/LICENSE.md").read_bytes())
