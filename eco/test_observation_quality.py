"""Replay source failures without treating them as field measurements."""
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from observations import STATION, Monitor, air_record, current, met_record, model_record, weather_record

UTC = timezone.utc
NOW = datetime(2026,12,5,10,0,tzinfo=UTC)

def air(value, at, coords=None):
    return {"pm25":value,"received_at":at,"device_id":STATION,
            "sensorlocation":"Example sensor","latlong":coords if coords is not None else {"lat":-37.8,"lon":144.96}}

def weather(at):
    return {"wmo":95936,"air_temp":20,"rel_hum":52,"wind_spd_kmh":0,"aifstime_utc":at}

class RecordQuality(unittest.TestCase):
    def test_air_ignores_invalid_rows_and_future_clocks_and_selects_newest_valid(self):
        rows=[None,air(3,'2026-12-05T08:42:00+00:00'),air(2,'not a timestamp'),
              air(0,'2026-12-05T09:45:00+00:00'),air(5,'2026-12-05T12:45:00+00:00'),
              air(6,'2026-12-05T09:59:00+00:00',{'lat':999,'lon':144.96}),
              air(5,'2026-12-05T09:58:00')]
        r=air_record({'results':rows},NOW)
        self.assertEqual(r['pm25'],0)
        self.assertEqual(r['at'],'2026-12-05T09:45:00+00:00')
        self.assertEqual(current(r,NOW,15*60)['state'],'recent')
        self.assertEqual(current(r,NOW,14*60)['state'],'stale')

    def test_weather_ignores_malformed_row_and_future_even_when_list_unsorted(self):
        rows=[weather('20261205074000'),weather('bad-timestamp'),weather('20261205101600'),weather('20261205095700')]
        r=weather_record({'observations':{'data':rows}},NOW)
        self.assertEqual(r['wind'],0)
        self.assertEqual(r['at'],'2026-12-05T09:57:00+00:00')

    def test_provider_rollback_does_not_overwrite_newer_cached_timestamp(self):
        m=Monitor(refresh_seconds=0)
        earlier=air(8,'2026-12-04T09:40:00+00:00')
        later=air(7,'2026-12-04T09:50:00+00:00')
        call_count=0
        def fake(url):
            nonlocal call_count
            if 'microclimate' in url:
                call_count+=1
                return {'results':[later if call_count==1 else earlier]}
            return {'observations':{'data':[weather('20261204095000')]}}
        with patch('observations.fetch',side_effect=fake):
            b,a=m.read(),m.read()
        self.assertEqual(b['air']['pm25'],7)
        self.assertEqual(a['air']['pm25'],7)
        self.assertTrue(a['air']['feedError'])
        self.assertFalse(a['weather']['feedError'])

    def test_no_valid_sensor_fails_closed(self):
        with self.assertRaises(ValueError):
            air_record({'results':[air(0,'2026-12-05T22:30:00+00:00')]},NOW)

def model_example(*, air=False):
    values = {"pm2_5": (0, "μg/m³"), "pm10": (9.5, "μg/m³")} if air else {
        "temperature_2m": (20.5, "°C"), "relative_humidity_2m": (51, "%"), "wind_speed_10m": (0, "km/h")}
    return {"latitude": -37.8, "longitude": 145.0, "utc_offset_seconds": 0,
            "current_units": {"time": "unixtime", **{k: u for k, (_, u) in values.items()}},
            "current": {"time": int(NOW.timestamp()) - 900, **{k: x for k, (x, _) in values.items()}}}

class HostedSourceQuality(unittest.TestCase):
    def test_model_zero_and_explicit_regional_resolution_are_preserved(self):
        w = model_record(model_example(), NOW)
        pm = model_record(model_example(air=True), NOW, air=True)
        self.assertEqual((w["temp"], w["wind"], w["kind"]), (20.5, 0, "model"))
        self.assertEqual((pm["pm25"], pm["pm10"], pm["gridKm"], pm["source"]), (0, 9.5, 45, "cams-global"))
        self.assertEqual(current(pm, NOW, 600)["state"], "stale")

    def test_wrong_unit_future_wrong_grid_and_missing_values_are_rejected(self):
        for field, key, value in (
            ("current_units", "pm2_5", "mg/m³"), ("current", "time", int(NOW.timestamp()) + 600),
            ("current", "pm10", None), ("current", "pm10", float("nan")),
            ("current", "time", 10**98),
        ):
            sample = model_example(air=True)
            sample[field][key] = value
            with self.subTest(field=field, key=key, value=value), self.assertRaises((ValueError, OverflowError)):
                model_record(sample, NOW, air=True)
        with self.assertRaises(ValueError):
            model_record({**model_example(), "latitude": 50}, NOW)

    def test_stale_or_missing_sensor_never_inherits_the_regional_air_value(self):
        calls = []
        def fake(url):
            calls.append(url)
            if "melbourne.vic" in url:
                raise OSError("Municipal feed unavailable")
            return model_example(air="air-quality" in url)
        monitor = Monitor(model_feeds=True)
        with patch("observations.fetch", side_effect=fake), patch("observations.fetch_met", side_effect=OSError) as met:
            first, second = monitor.read(), monitor.read()
        self.assertEqual(met.call_count, 1)
        self.assertEqual(first["weather"]["source"], "open-meteo")
        self.assertEqual(len(calls), 3)
        self.assertEqual(first["regionalAir"]["pm25"], 0)
        self.assertEqual(first["air"], {"state": "unavailable", "feedError": True})
        self.assertEqual(second["air"], first["air"])
        self.assertTrue(any("domains=cams_global" in u for u in calls))

    def test_met_hour_selection_conversion_and_three_hour_cache(self):
        def frame(h, wind):
            return {"time": f"2026-12-05T{h:02}:00:00+00:00", "data": {
                "instant": {"details": {"air_temperature": 20, "relative_humidity": 45, "wind_speed": wind}}}}
        payload = {"geometry": {"coordinates": [144.9658, -37.8031, 50]}, "properties": {
            "meta": {"updated_at": "2026-12-05T03:30:00Z",
                     "units": {"air_temperature": "celsius", "relative_humidity": "%", "wind_speed": "m/s"}},
            "timeseries": [frame(11, 5), frame(10, 2), frame(9, 1), frame(13, 2)]}}
        self.assertEqual(met_record(payload, NOW)["wind"], 7.2)
        monitor = Monitor(model_feeds=True)
        with patch("observations.fetch_met", return_value=(payload, {"Last-Modified": "test-date"})) as met:
            self.assertEqual(monitor.model_weather(NOW)["source"], "met-no")
            self.assertEqual(monitor.model_weather(NOW+timedelta(hours=1))["wind"], 18.0)
            self.assertEqual(met.call_count, 1)
            self.assertEqual(monitor.model_weather(NOW+timedelta(hours=3))["source"], "met-no")
            self.assertEqual(met.call_args.args, ("test-date",))
