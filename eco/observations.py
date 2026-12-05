"""Public municipal observations, kept separate from the planning model."""
import json
import math
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

AIR_SOURCE = "https://data.melbourne.vic.gov.au/explore/dataset/microclimate-sensors-data/"
AIRWATCH = "https://www.epa.vic.gov.au/check-air-and-water-quality?type=air"
BOM_SOURCE = "https://www.bom.gov.au/products/IDV60901/IDV60901.95936.shtml"
AIR_API = "https://data.melbourne.vic.gov.au/api/explore/v2.1/catalog/datasets/microclimate-sensors-data/records"
BOM_API = "https://www.bom.gov.au/fwo/IDV60901/IDV60901.95936.json"
# Documented street-level reference in the municipal network.
# It is not located inside the Carlton pilot.
STATION = "ICTMicroclimate-08"
# Open-Meteo free access is only used in the private noncommercial preview.
PILOT_LAT, PILOT_LON = -37.803148, 144.965761
MET_API = "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-37.8031&lon=144.9658"
WEATHER_API = "https://api.open-meteo.com/v1/forecast"
CAMS_API = "https://air-quality-api.open-meteo.com/v1/air-quality"
MODEL_PARAMS = dict(latitude=PILOT_LAT, longitude=PILOT_LON, timezone="GMT",
                    timeformat="unixtime", forecast_days=1)
MODEL_WEATHER = {"temperature_2m": ("temp", "°C", -40, 65),
                 "relative_humidity_2m": ("rh", "%", 0, 100),
                 "wind_speed_10m": ("wind", "km/h", 0, 350)}
MODEL_AIR = {"pm2_5": ("pm25", "μg/m³", 0, 5000),
             "pm10": ("pm10", "μg/m³", 0, 5000)}


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "VerdantIQ/1.0 environmental pilot", "Accept": "application/json"}), timeout=10) as response:
        if response.status != 200:
            raise ValueError("Upstream request not successful")
        return json.loads(response.read(350000))

def number(v, lo, hi):
    return v if type(v) in (int, float) and math.isfinite(v) and lo <= v <= hi else None

def stamp(value):
    d = datetime.fromisoformat(value)
    if d.tzinfo is None:
        raise ValueError("Unzoned time")
    return d.astimezone(timezone.utc).isoformat()

def _eligible_time(at, now):
    return now is None or (datetime.fromisoformat(at) - now).total_seconds() <= 300

def air_record(payload, now=None):
    candidates = []
    for row in payload["results"]:
        if not isinstance(row, dict) or row.get("device_id") != STATION:
            continue
        pm = number(row.get("pm25"), 0, 5000)
        ll = row.get("latlong")
        name = row.get("sensorlocation")
        if pm is None or not isinstance(ll, dict) or not isinstance(name, str) or not name.strip():
            continue
        lon, lat = number(ll.get("lon"), -180, 180), number(ll.get("lat"), -90, 90)
        if None in (lon, lat):
            continue
        try:
            at = stamp(row.get("received_at"))
            if _eligible_time(at, now):
                candidates.append({"at": at, "pm25": pm, "name": name.strip(),
                                   "coordinates": [lon, lat]})
        except (TypeError, ValueError, OverflowError):
            continue
    if not candidates:
        raise ValueError("No valid particulate reading")
    return max(candidates, key=lambda row: datetime.fromisoformat(row["at"]))

def weather_record(payload, now=None):
    candidates = []
    for row in payload["observations"]["data"]:
        if not isinstance(row, dict) or row.get("wmo") != 95936:
            continue
        temp, rh, wind = (number(row.get(k), lo, hi) for k, lo, hi in (
            ("air_temp", -40, 65), ("rel_hum", 0, 100), ("wind_spd_kmh", 0, 350)))
        if None in (temp, rh, wind):
            continue
        try:
            t = datetime.strptime(row["aifstime_utc"], "%Y%m%d%H%M%S").replace(tzinfo=timezone.utc)
            at = t.isoformat()
            if _eligible_time(at, now):
                candidates.append({"at": at, "name": "Melbourne (Olympic Park)",
                                   "temp": temp, "rh": rh, "wind": wind})
        except (KeyError, TypeError, ValueError, OverflowError):
            continue
    if not candidates:
        raise ValueError("No valid observation")
    return max(candidates, key=lambda row: datetime.fromisoformat(row["at"]))

def model_record(payload, now, *, air=False):
    """A valid-time estimate for this area, never a station measurement."""
    data, units = payload["current"], payload["current_units"]
    if type(data.get("time")) is not int or units.get("time") != "unixtime" or payload.get("utc_offset_seconds") != 0:
        raise ValueError("Invalid model timestamp")
    timestamp = datetime.fromtimestamp(data["time"], tz=timezone.utc)
    at = timestamp.isoformat()
    if not _eligible_time(at, now):
        raise ValueError("Model time is in the future")
    lon = number(payload.get("longitude"), PILOT_LON - .5, PILOT_LON + .5)
    lat = number(payload.get("latitude"), PILOT_LAT - .5, PILOT_LAT + .5)
    if None in (lon, lat):
        raise ValueError("Model grid cell is outside the pilot region")
    parsed = {}
    for key, (name, unit, lo, hi) in (MODEL_AIR if air else MODEL_WEATHER).items():
        value = number(data.get(key), lo, hi)
        if value is None or units.get(key) != unit:
            raise ValueError("Missing model value or unexpected unit")
        parsed[name] = value
    return {**parsed, "kind": "model", "at": at, "coordinates": [lon, lat],
            "source": "cams-global" if air else "open-meteo",
            **({"gridKm": 45} if air else {})}


def met_record(payload, now):
    lon, lat, *_ = payload["geometry"]["coordinates"]
    if number(lon, PILOT_LON - .01, PILOT_LON + .01) is None or number(lat, PILOT_LAT - .01, PILOT_LAT + .01) is None:
        raise ValueError("Wrong forecast location")
    properties = payload["properties"]
    issued = stamp(properties["meta"]["updated_at"])
    if not _eligible_time(issued, now):
        raise ValueError("Forecast issue time is in the future")
    fields = {"air_temperature": ("celsius", -40, 65), "relative_humidity": ("%", 0, 100),
              "wind_speed": ("m/s", 0, 97)}
    if any(properties["meta"]["units"].get(k) != spec[0] for k, spec in fields.items()):
        raise ValueError("MET weather forecast unit mismatch")
    candidates = []
    for row in properties["timeseries"]:
        at = stamp(row["time"])
        if datetime.fromisoformat(at) > now:
            continue
        details = row["data"]["instant"]["details"]
        values = [number(details.get(k), lo, hi) for k, (_, lo, hi) in fields.items()]
        if None not in values:
            candidates.append((at, *values))
    if not candidates:
        raise ValueError("No valid forecast hour at or before now")
    at, temp, rh, wind = max(candidates)
    return {"at": at, "issued": issued, "temp": temp, "rh": rh, "wind": round(wind*3.6, 1),
            "kind": "model", "source": "met-no", "coordinates": [lon, lat]}


def fetch_met(modified=None):
    headers = {"User-Agent": "VerdantIQ/0.1 github.com/ahpa5246-lgtm/Afforestation",
               "Accept": "application/json"}
    if modified:
        headers["If-Modified-Since"] = modified
    try:
        with urlopen(Request(MET_API, headers=headers), timeout=7) as response:
            return json.loads(response.read(350000)), response.headers
    except HTTPError as error:
        if error.code == 304:
            return None, error.headers
        raise


def _model_url(base, keys, **settings):
    return base + "?" + urlencode({**MODEL_PARAMS, "current": ",".join(keys), **settings})


def current(record, now, fresh):
    if record is None:
        return {"state": "unavailable"}
    age = (now - datetime.fromisoformat(record["at"])).total_seconds()
    if age < -300:
        return {"state": "unavailable"}
    return {**record, "state": "recent" if age <= fresh else "stale"}

class Monitor:
    def __init__(self, refresh_seconds=900, *, model_feeds=False):
        self.model_feeds = model_feeds
        self.cache = {}
        self.failed = set()
        self.interval = refresh_seconds
        self.lock = threading.Lock()
        self.last_attempt = -float("inf")
        self.met_document = None
        self.met_due = -float("inf")
        self.met_modified = None

    def model_weather(self, now):
        # MET updates global forecasts every 6h and asks callers to wait ≥3h.
        if now.timestamp() >= self.met_due:
            self.met_due = now.timestamp() + 3 * 3600
            try:
                payload, headers = fetch_met(self.met_modified)
                if payload is not None:
                    self.met_document = payload
                self.met_modified = headers.get("Last-Modified") or self.met_modified
                if headers.get("Expires"):
                    try:
                        self.met_due = max(self.met_due, parsedate_to_datetime(headers["Expires"]).timestamp())
                    except (ValueError, OverflowError, TypeError):
                        pass
            except (OSError, ValueError, TypeError):
                pass
        if self.met_document is not None:
            try:
                estimate = met_record(self.met_document, now)
                issued = datetime.fromisoformat(estimate["issued"])
                if (now-issued).total_seconds() <= 12*3600 and current(estimate, now, 5400)["state"] == "recent":
                    return estimate
            except (ValueError, TypeError, AttributeError, OSError, KeyError, IndexError, OverflowError):
                pass
        return model_record(fetch(_model_url(WEATHER_API, MODEL_WEATHER)), now)

    def refresh(self):
        with self.lock:
            if time.monotonic() - self.last_attempt < self.interval:
                return
            self.last_attempt = time.monotonic()
            started_at = datetime.now(timezone.utc)
            air_url = AIR_API + "?" + urlencode({"where": f"device_id='{STATION}' AND pm25 is not null",
                                                   "order_by": "received_at desc", "limit": 8})
            feeds = [("air", air_url, air_record)]
            if self.model_feeds:
                feeds += [("regionalAir", _model_url(CAMS_API, MODEL_AIR, domains="cams_global"),
                           lambda payload, now: model_record(payload, now, air=True))]
            else:
                feeds.append(("weather", BOM_API, weather_record))
            with ThreadPoolExecutor(max_workers=3) as pool:
                pending = {key: pool.submit(lambda u=url, p=parser: p(fetch(u), started_at))
                           for key, url, parser in feeds}
                if self.model_feeds:
                    pending["weather"] = pool.submit(self.model_weather, started_at)
                for key, task in pending.items():
                    try:
                        latest = task.result()
                        cached = self.cache.get(key)
                        if cached and datetime.fromisoformat(latest["at"]) < datetime.fromisoformat(cached["at"]):
                            self.failed.add(key)
                            continue
                        self.cache[key] = latest
                        self.failed.discard(key)
                    except (ValueError, TypeError, AttributeError, OSError, KeyError, OverflowError):
                        self.failed.add(key)

    def read(self):
        self.refresh()
        with self.lock:
            now = datetime.now(timezone.utc)
            ages = {"air": 5400, "weather": 5400}
            if self.model_feeds:
                ages["regionalAir"] = 7200
            result = {key: {**current(self.cache.get(key), now, maxage), "feedError": key in self.failed}
                      for key, maxage in ages.items()}
        return {**result, "checked": now.isoformat()}
