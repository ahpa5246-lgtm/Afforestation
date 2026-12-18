"""Extract a small auditable AusTraits subset from the pinned public CSV mirror."""
import csv
import gzip
import hashlib
import json
import sys
from pathlib import Path

RELEASE = "7.0.0"
DOI = "https://doi.org/10.5281/zenodo.15718081"
MIRROR = ("https://raw.githubusercontent.com/globalbioticinteractions/austraits/"
          "3d2d8bdf4d5c1da12b23c8af7a2185dd51720158/austraits-7.0.0/traits.csv.gz")
HASH = "51b5b808e727266879746b23afc038d2f618cbde446c3f57b790532a346e156d"
SOURCES = {
    "Allocasuarina verticillata": ("RBGV_2023", "0288", {"minimum", "maximum"}),
    "Eucalyptus leucoxylon": ("RBGV_2023", "2045", {"maximum"}),
    "Eucalyptus sideroxylon": ("ABRS_2023", "07411", {"maximum"}),
}


def extract(path):
    with Path(path).open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != HASH:
            raise ValueError("AusTraits mirror checksum mismatch")
    species = {taxon: [] for taxon in SOURCES}
    with gzip.open(path, "rt", encoding="utf-8", errors="surrogateescape", newline="") as f:
        for r in csv.DictReader(f):
            taxon = r["taxon_name"]
            if taxon not in SOURCES or r["trait_name"] != "plant_height":
                continue
            dataset, observation, kinds = SOURCES[taxon]
            if (r["dataset_id"], r["observation_id"]) != (dataset, observation):
                continue
            if (r["unit"], r["entity_type"], r["life_stage"]) != ("m", "species", "adult"):
                raise ValueError(f"Unexpected metadata: {taxon}, {observation}")
            if r["value_type"] not in kinds:
                raise ValueError(f"Unexpected height statistic: {taxon}, {observation}")
            species[taxon].append({
                "dataset": dataset, "observation": observation,
                "value": float(r["value"]), "unit": r["unit"], "kind": r["value_type"],
                "lifeStage": r["life_stage"], "entityType": r["entity_type"],
            })
    for taxon, rows in species.items():
        kinds = SOURCES[taxon][2]
        if len(rows) != len(kinds) or {r["kind"] for r in rows} != kinds:
            raise ValueError(f"Missing or duplicate height records: {taxon}")
        rows.sort(key=lambda r: r["value"])
    return {"release": RELEASE, "doi": DOI, "mirror": MIRROR, "mirrorSha256": HASH,
            "license": "CC BY 4.0", "species": species}


if __name__ == "__main__":
    print(json.dumps(extract(sys.argv[1]), indent=2))
