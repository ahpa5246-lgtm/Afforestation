import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from observations import STATION, Monitor, air_record, current, weather_record
from thermal import ELIGIBLE, POINTS, answer, metrics, thermal_field, validate_plan

class Observations(unittest.TestCase):
    def test_station_and_valid_data_only(self):
        row = {"device_id": STATION, "pm25": 0, "received_at":"2026-11-22T13:59:10+00:00",
               "sensorlocation":"Fixture", "latlong":{"lon":144.96,"lat":-37.81}}
        record = air_record({"results":[{**row,"device_id":"other","pm25":99}, {**row,"pm25":None},row]})
        self.assertEqual(record["pm25"], 0)
        self.assertEqual(current(record, datetime(2026, 12, 4, tzinfo=timezone.utc), 5400)["state"], "stale")
        self.assertEqual(current(record, datetime(2026, 11, 22, 14, tzinfo=timezone.utc), 5400)["state"], "recent")
        self.assertEqual(current(record, datetime(2026, 11, 21, 14, tzinfo=timezone.utc), 5400)["state"], "unavailable")
        self.assertEqual(current(None, datetime.now(timezone.utc), 5400), {"state":"unavailable"})

    def test_weather_zero_wind_is_real(self):
        r = {"wmo":95936,"air_temp":16,"rel_hum":68,"wind_spd_kmh":0,"aifstime_utc":"20261204180000"}
        self.assertEqual(weather_record({"observations":{"data":[{**r,"wmo":42},r]}})["wind"], 0)

    def test_feeds_fail_closed_and_poll_is_cached(self):
        monitor=Monitor()
        with patch("observations.fetch",side_effect=OSError) as fetch:
            for _ in range(2):
                self.assertEqual(monitor.read()["air"]["state"], "unavailable")
            self.assertEqual(fetch.call_count, 2)

class Thermal(unittest.TestCase):
    def test_limits_and_spacing(self):
        x, z = map(int, sorted(ELIGIBLE)[0].split(","))
        self.assertEqual(validate_plan([[x,z,0]], 480, 70)[1:], (480,70))
        for picks, money, litres in [([[x,z,0]],2,900), ([[x,z,0]],10000,0), ([[x,z,0],[x,z,1]],10000,1000),
                                     ([[0,0,0]],10000,1000), ([[x,z,3]],10000,1000), ([[x,z,True]],10000,1000)]:
            with self.assertRaises(ValueError):
                validate_plan(picks, money, litres)

    def test_thresholds(self):
        self.assertEqual(metrics([30,32,38,42])["above"], 12)
        self.assertEqual(metrics([30,32,38,42])["severe"], 8)

    def test_wire_grid_does_not_round_samples_over_a_threshold(self):
        grid = (31.999, 32.0, 37.999, 38.0)
        r = thermal_field(grid)
        self.assertEqual(r["grid"], grid)
        self.assertEqual(r["above"], 12)
        self.assertEqual(r["severe"], 4)

    def test_no_budget_retains_real_baseline_and_affordable_tree_changes_field(self):
        x, z = map(int, sorted(ELIGIBLE)[0].split(","))
        zero=answer("hot",2,900,{})
        result=answer("hot",480,70,{"heat":[[x,z,0]]})
        self.assertEqual(zero["best"], "existing")
        self.assertEqual(result["result"]["existing"], zero["result"]["existing"])
        self.assertNotEqual(result["result"]["heat"]["grid"], zero["result"]["existing"]["grid"])
        self.assertEqual(len(POINTS), len(set(POINTS)))
        self.assertTrue(any(not (-42<=x<=42 and -72<=z<=26) for x,z in POINTS))
        self.assertGreaterEqual(result["result"][result["best"]]["above"],0)
        self.assertLessEqual(result["result"][result["best"]]["above"],zero["result"]["existing"]["above"])

if __name__ == "__main__":
    unittest.main()
