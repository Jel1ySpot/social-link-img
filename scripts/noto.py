"""Build the Noto catalog in WSL with fontTools. No network access at render time."""
import gzip
import hashlib
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.parse import quote

from fontTools.ttLib import TTFont

revision = "ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9"
cache = Path(".test/noto") / revision
cache.mkdir(parents=True, exist_ok=True)


def download(url, name):
    target = cache / name
    if not target.exists():
        data = subprocess.check_output(
            ["curl", "-gfsS", "--max-time", "90", "--retry", "3", url]
        )
        target.write_bytes(data)
    return target.read_bytes()


def coverage(data):
    with TTFont(BytesIO(data), lazy=True) as font:
        return set(font.getBestCmap())


# Store only the extra code points that could need fallback.
builtin = coverage(gzip.decompress(Path("assets/NotoSansSC.ttf.gz").read_bytes()))


def ranges_for(points):
    ranges = []
    for point in sorted(points):
        if ranges and ranges[-1] + 1 == point:
            ranges[-1] = point
        else:
            ranges.extend([point, point])
    return ranges


def entry(item):
    path = item["path"]
    data = download(f"https://raw.githubusercontent.com/google/fonts/{revision}/{quote(path)}", path.split("/")[1] + ".ttf")
    blob = b"blob %d\0" % len(data) + data
    if hashlib.sha1(blob).hexdigest() != item["sha"]:
        raise ValueError(path)
    with TTFont(BytesIO(data), lazy=True) as font:
        name = font["name"].getBestFamilyName()
    return dict(id=path.split("/")[1], name=name, path=quote(path),
                size=len(data), sha256=hashlib.sha256(data).hexdigest())


tree = json.loads(download(f"https://api.github.com/repos/google/fonts/git/trees/{revision}?recursive=1", "tree.json"))
assert not tree["truncated"] and tree["sha"] == revision
items = [f for f in tree["tree"] if re.fullmatch(
    r"ofl/(notosans\w*)/Noto\w+(?:-Regular|\[.*\])\.ttf", f["path"]
) and "_todelist" not in f["path"] and "Italic" not in f["path"] and not f["path"].startswith("ofl/notosanssc/")]
with ThreadPoolExecutor(max_workers=6) as pool:
    fonts = list(pool.map(entry, items))
assert len(fonts) == len({f["id"] for f in fonts}) and len(fonts) > 140
# Ship CJK coverage offline. Keep regional duplicates in the optional full fonts.
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont

extras = []
for region in ["JP", "TC", "HK", "KR"]:
    item = next(f for f in fonts if f["id"] == "notosans" + region.lower())
    font = TTFont(cache / (item["id"] + ".ttf"), recalcTimestamp=False)
    missing = set(font.getBestCmap()) - builtin
    if not missing:
        continue
    options = subset.Options()
    options.hinting = False
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=missing)
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": 450}, inplace=True, updateFontNames=False)
    out = BytesIO()
    font.save(out)
    assert coverage(out.getvalue()) >= missing
    builtin.update(missing)
    filename = f"NotoSans{region}.ttf.gz"
    Path("assets", filename).write_bytes(gzip.compress(out.getvalue(), mtime=0))
    extras.append(dict(name=item["name"], file=filename, ranges=ranges_for(missing)))

for f in fonts:
    f["ranges"] = ranges_for(coverage((cache / (f["id"] + ".ttf")).read_bytes()) - builtin)
Path("assets/noto.json").write_text(json.dumps(dict(revision=revision, fonts=fonts, extras=extras), separators=(",", ":")) + "\n")
print(len(fonts), sum(f["size"] for f in fonts))
