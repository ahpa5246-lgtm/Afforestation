import importlib.util
import json
import unittest
from unittest.mock import patch
import numpy as np

from heat_preview import experiment, model, MAX_TREES
from strategy import CANDIDATES, compatible
from thermal import POINTS, PROFILES, ROOT

class SketchPreview(unittest.TestCase):
    def test_artifact_admitted_and_entire_layouts_split(self):
        trained=model()
        self.assertIsNotNone(trained)
        self.assertEqual(trained['testLayouts'],18)
        self.assertEqual(len(trained['layers']),3)
        for split in ('validation','test'):
            a=trained['metrics'][split]
            self.assertLess(a['network']['affectedMae'],a['linear']['affectedMae'])
        spec=importlib.util.spec_from_file_location('trainer',ROOT/'eco/train-heat-preview.py')
        m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
        portfolios=list(m.layouts())
        self.assertEqual(len(set(portfolios)),86)
        self.assertTrue(all(1<=len(p)<=MAX_TREES for p in portfolios))
        self.assertTrue(all(all(compatible(a,b) for i,a in enumerate(p) for b in p[:i]) for p in portfolios))
    def test_invalid_inputs_are_rejected_before_solver(self):
        p=list(CANDIDATES[0])
        for case,picks,budget,water in [('other',[p],1000,550),('hot',[p],2,500),('hot',[p],8000,0),('hot',[p,p],30000,3500),('hot',[p]*7,30000,3500)]:
            with self.assertRaises(ValueError):
                experiment(case,picks,budget,water)
    def test_preview_and_physics_stay_distinct_and_preview_uses_no_proposal_physics(self):
        p=CANDIDATES[len(CANDIDATES) // 2]
        from heat_preview import solve
        with patch('heat_preview.solve',wraps=solve) as solve_call:
            approx=experiment('hot',[list(p)],8000,900)
            self.assertTrue(all(arg.args[1]==() for arg in solve_call.call_args_list))
        physical=experiment('hot',[list(p)],8000,900,True)
        self.assertEqual(approx['kind'],'neural-preview')
        self.assertEqual(physical['kind'],'physics')
        self.assertNotIn('physics',approx)
        self.assertIn('physics',physical)
        json.dumps(physical,allow_nan=False)
        self.assertEqual(approx['picks'],physical['picks'])
        self.assertEqual(approx['cost'],PROFILES[p[2]][2])
        self.assertEqual(len(approx['delta']),len(POINTS))
        self.assertTrue(np.isfinite(approx['delta']).all())
        self.assertNotEqual(approx['delta'],physical['delta'])
    def test_missing_model_does_not_substitute_a_fake_grid(self):
        p=list(CANDIDATES[0])
        with patch('heat_preview.model',return_value=None):
            with self.assertRaisesRegex(ValueError,'not qualified'):
                experiment('hot',[p],5000,500)
            exact=experiment('hot',[p],5000,500,True)
            self.assertEqual(exact['kind'],'physics')
