"""Audit geometry independently from the browser grid generator."""
import json
import unittest
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from thermal import ELIGIBLE, ROOT, validate_plan

class Siting(unittest.TestCase):
    def test_every_eligible_centre_is_clear_of_mapped_hardscape(self):
        surfaces = json.loads((ROOT / "data/carlton-road-surfaces.json").read_text())["surfaces"]
        paths = json.loads((ROOT / "eco/footpaths.json").read_text())["polygons"]
        shape = unary_union([Polygon(p[0], p[1:]).buffer(0) for p in paths + sum(surfaces.values(), [])])
        self.assertEqual(len(ELIGIBLE), 11)
        for key in ELIGIBLE:
            self.assertGreater(shape.distance(Point(*map(int, key.split(",")))), 1, key)

    def test_api_gate_rejects_former_candidates_on_or_too_close_to_pavement(self):
        for x, z in [(-18, -64), (-34, -56), (22, -40)]:
            with self.assertRaisesRegex(ValueError, "candidate grid"):
                validate_plan([[x, z, 0]], 8000, 900)

    def test_heat_water_and_canopy_strategies_share_site_screen(self):
        from strategy import strategy
        for focus in ("heat", "water", "canopy"):
            with self.subTest(focus=focus):
                r = strategy(8000, 900, "mixed", focus, {})
                a = r["result"][r["best"]]
                baseline = r["result"]["existing"]
                self.assertTrue(a["picks"])
                self.assertTrue(a["nonworsening"])
                for layout in r["result"].values():
                    self.assertLessEqual(layout["cost"], r["budget"])
                    self.assertLessEqual(layout["water"], r["water"])
                    self.assertTrue(all(f"{x},{z}" in ELIGIBLE for x, z, _ in layout["picks"]))
                for w in ("hot", "warm"):
                    self.assertLessEqual(a["cases"][w]["severe"], baseline["cases"][w]["severe"])
                    self.assertLessEqual(a["cases"][w]["above"], baseline["cases"][w]["above"])
