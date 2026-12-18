import unittest
from unittest.mock import patch

import compound
from thermal import CASES, ELIGIBLE, POINTS, solve

WEATHER = dict(air=40, rh=15, wind=10, irrigationLoss=60)


class CompoundClimateTests(unittest.TestCase):
    def test_dry_air_is_not_soil_or_fire_risk_and_available_water_is_rounded_down(self):
        self.assertAlmostEqual(compound.vpd(40, 15), 6.27, places=2)
        out = compound.experiment(WEATHER, 8000, 351, {})
        self.assertEqual(out["waterAvailable"], 140)
        self.assertEqual(out["best"], "existing")
        self.assertNotIn("fireRisk", out)

    def test_all_weather_variables_reach_the_real_solver_at_the_same_time(self):
        a = compound.solve_custom(34, 32, 2.5, ())
        b = compound.solve_custom(40, 15, 10, ())
        self.assertEqual(len(b), len(POINTS))
        self.assertAlmostEqual(sum(abs(x-y) for x, y in zip(a, solve("hot", ()))), 0, places=5)
        self.assertGreater(sum(abs(x-y) for x, y in zip(a, b)), 100)

    def test_budget_and_water_screen_uses_effective_not_original_cap(self):
        x, z = map(int, sorted(ELIGIBLE)[0].split(","))
        with self.assertRaisesRegex(ValueError, "irrigation cap"):
            compound.experiment(dict(WEATHER,irrigationLoss=100), 8000, 900, {"compact":[[x,z,0]]})
        for change in [dict(air=float("nan")),dict(wind=18),dict(rh=0),dict(irrigationLoss=-1)]:
            with self.assertRaises(ValueError):
                compound.experiment(dict(WEATHER,**change),8000,900,{})

    def test_winner_is_based_on_paired_heat_fields_and_rejects_worsening(self):
        x, z = map(int, sorted(ELIGIBLE)[0].split(","))
        with patch.object(compound,"solve_custom",side_effect=lambda a,r,w,p:(38.5 if p else 40.0,)*len(POINTS)):
            out=compound.experiment(WEATHER,8000,900,{"compact":[[x,z,0]]})
        self.assertEqual(out["best"],"compact")
        self.assertEqual(out["result"]["compact"]["water"],70)
        self.assertEqual(out["settings"],WEATHER)


if __name__ == "__main__":
    unittest.main()
