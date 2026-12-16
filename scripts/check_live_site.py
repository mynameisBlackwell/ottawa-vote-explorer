import csv
import io
import json
import time
from urllib.error import URLError
from urllib.request import urlopen


SITE = "https://mynameisblackwell.github.io/ottawa-vote-explorer"
REQUIRED_PATHS = (
    "/",
    "/app.js",
    "/styles.css",
    "/data/ottawa_all_votes_since_2022.json",
    "/data/ottawa_environmental_motions.json",
    "/data/ottawa_all_votes_summary_since_2022.json",
    "/data/campaign_commitments.json",
    "/data/ottawa_sutcliffe_environmental_votes.csv",
    "/data/ottawa_sutcliffe_environmental_votes.geojson",
    "/data/ARCGIS_STORYMAP_METADATA.txt",
)


def fetch(path):
    last_error = None
    for attempt in range(3):
        try:
            with urlopen(f"{SITE}{path}", timeout=20) as response:
                body = response.read()
                if response.status != 200 or not response.geturl().startswith(SITE):
                    raise RuntimeError(f"{path} returned an unexpected response")
                return body
        except (URLError, TimeoutError) as error:
            last_error = error
            if attempt < 2:
                time.sleep(attempt + 1)
    raise RuntimeError(f"{path} failed after three attempts: {last_error}")


responses = {path: fetch(path) for path in REQUIRED_PATHS}
page = responses["/"].decode("utf-8")
if "Sutcliffe Tracker | Mark Sutcliffe" not in page:
    raise RuntimeError("The live home page does not contain the expected tracker title")
if "Content-Security-Policy" not in page or "id=\"methodology\"" not in page:
    raise RuntimeError("The live home page is missing security policy or methodology")
if "function safeExternalUrl(value)" not in responses["/app.js"].decode("utf-8"):
    raise RuntimeError("The live app is missing HTTPS-only source URL validation")

for path in (
    "/data/ottawa_all_votes_since_2022.json",
    "/data/ottawa_environmental_motions.json",
    "/data/ottawa_all_votes_summary_since_2022.json",
    "/data/campaign_commitments.json",
    "/data/ottawa_sutcliffe_environmental_votes.geojson",
):
    json.loads(responses[path])

vote_rows = list(csv.DictReader(io.StringIO(
    responses["/data/ottawa_sutcliffe_environmental_votes.csv"].decode("utf-8-sig")
)))
if len(vote_rows) != 79:
    raise RuntimeError(f"Expected 79 retained vote rows, found {len(vote_rows)}")

print(f"Live site and {len(REQUIRED_PATHS) - 1} required assets are healthy.")
