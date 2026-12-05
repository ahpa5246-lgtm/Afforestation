import unittest
from unittest.mock import patch
import numpy as np

import strategy as engine
from thermal import PROFILES

class Strategy(unittest.TestCase):
    def test_pool_deterministic_and_every_candidate_feasible(self):
        layouts=engine.make_pool(4000,450,'2')
        self.assertTrue(layouts)
        self.assertEqual(layouts,engine.make_pool(4000,450,'2'))
        for p in layouts:
            self.assertTrue(all(k==2 for _,_,k in p))
            validated,cost,water=engine.validate_plan(list(map(list,p)),4000,450)
            self.assertEqual(validated,p)
            self.assertLessEqual(cost,4000)
            self.assertLessEqual(water,450)

    def test_tiny_and_zero_water_budgets_have_no_plan(self):
        for caps in [(2,900),(30000,0)]:
            with patch('strategy.solve',return_value=(35.,33.,38.)):
                r=engine.strategy(*caps,'mixed','heat',{})
            self.assertEqual(r['best'],'existing')
            self.assertEqual(r['screened'],0)
            self.assertEqual(set(r['result']),{'existing'})
            self.assertEqual(r['result']['existing']['water'],0)

    def test_two_weather_guard_rejects_a_plan_with_larger_overall_relief(self):
        x,z=engine.SITES[0]
        def solve(case,p):
            return (30.,30.,30.) if p and case=='hot' else (38.,38.,38.) if p else (41.,41.,37.) if case=='hot' else (32.,31.,30.)
        with patch('strategy.solve',side_effect=solve),patch('strategy.make_pool',return_value=[]):
            r=engine.strategy(500,70,'0','heat',{'uniform':[[x,z,0]]})
        self.assertFalse(r['result']['uniform']['nonworsening'])
        self.assertEqual(r['best'],'existing')

    def test_water_priority_retains_at_least_80_percent(self):
        p,q=engine.SITES[0],engine.SITES[1]
        dense=(*p,2); low=(*q,0)
        def solve(case,picks):
            return tuple([22.]*3) if picks==(dense,) else tuple([22.1]*3) if picks==(low,) else tuple([25.]*3)
        with patch('strategy.solve',side_effect=solve),patch('strategy.make_pool',return_value=[]):
            args=(2000,350,'mixed')
            plans={'uniform':[list(dense)], 'shade':[list(low)]}
            heat=engine.strategy(*args,'heat',plans)
            water=engine.strategy(*args,'water',plans)
        self.assertEqual(heat['best'],'uniform')
        self.assertEqual(water['best'],'shade')
        self.assertLess(water['result']['shade']['water'], heat['result']['uniform']['water'])
        self.assertGreaterEqual(water['result']['shade']['score'],.8*heat['result']['uniform']['score'])

    def test_model_artifact_matches_local_inputs(self):
        info=engine.weights()
        self.assertIsNotNone(info)
        self.assertIn(info['active'],('geometry','linear','neural'))
        self.assertEqual(sum(info['report'][s] for s in ('training','validation','test')),200)
        x=np.zeros((1,28))
        self.assertTrue(np.isfinite(engine.infer(info,x,'neural')).all())

    def test_canopy_union_counts_overlaps_once(self):
        x,z=engine.SITES[0]; p=(x,z,2)
        before=engine.canopy(())
        after=engine.canopy((p,))
        self.assertEqual(before['added'],0)
        self.assertEqual(engine.canopy((p,p)),after)
        self.assertLessEqual(after['historical']+after['added'],after['area'])

    def test_actual_physics_budget_and_weather(self):
        r=engine.strategy(8000,900,'mixed','heat',{})
        self.assertGreater(r['screened'],0)
        self.assertLessEqual(r['result'][r['best']]['cost'],8000)
        self.assertTrue(r['result'][r['best']]['nonworsening'])
        for d in r['result'].values():
            self.assertEqual(set(d['cases']),{'hot','warm'})
            self.assertEqual(len(d['cases']['hot']['grid']),len(engine.POINTS))
            self.assertNotEqual(d['cases']['hot']['grid'],d['cases']['warm']['grid'])
            for s in d['cases'].values():
                for t,k in ((32,'above'),(38,'severe')):
                    self.assertEqual(s[k], sum(x>=t for x in s['grid'])*r['cellArea'])

if __name__ == '__main__':
    unittest.main()
