import json
from pathlib import Path
from urllib.parse import urlparse


ROOT = Path(__file__).resolve().parents[1]
REQUIRED_FILES = (
    "index.html",
    "app.js",
    "styles.css",
    "data/ottawa_all_votes_since_2022.json",
    "data/ottawa_environmental_motions.json",
    "data/ottawa_all_votes_summary_since_2022.json",
    "data/campaign_commitments.json",
    "data/ottawa_sutcliffe_environmental_votes.csv",
    "data/ottawa_sutcliffe_environmental_votes.geojson",
    "data/ARCGIS_STORYMAP_METADATA.txt",
)


def check_urls(value, path="$"):
    if isinstance(value, dict):
        for key, item in value.items():
            if isinstance(item, str) and key.lower().endswith("url") and item:
                parsed = urlparse(item)
                if parsed.scheme != "https" or not parsed.hostname:
                    raise ValueError(f"{path}.{key} must be an absolute HTTPS URL")
            else:
                check_urls(item, f"{path}.{key}")
    elif isinstance(value, list):
        for index, item in enumerate(value):
            check_urls(item, f"{path}[{index}]")


for relative_path in REQUIRED_FILES:
    path = ROOT / relative_path
    if not path.is_file() or path.stat().st_size == 0:
        raise SystemExit(f"Required release file is missing or empty: {relative_path}")

for relative_path in REQUIRED_FILES:
    if not relative_path.endswith(".json"):
        continue
    with (ROOT / relative_path).open(encoding="utf-8") as data_file:
        data = json.load(data_file)
    check_urls(data, relative_path)

html = (ROOT / "index.html").read_text(encoding="utf-8")
required_csp_directives = (
    "default-src 'self'",
    "script-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
)
if any(directive not in html for directive in required_csp_directives):
    raise SystemExit("index.html is missing required Content Security Policy directives")

print(f"Validated {len(REQUIRED_FILES)} required release files and all JSON source URLs.")
