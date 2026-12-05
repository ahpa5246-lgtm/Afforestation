import unittest
import numpy as np
from canopy_loss import experiment, impact, removal
from thermal import CELL, CDSM, POINTS

class CanopyLoss(unittest.TestCase):
    def test_exact_count_nested_seed_and_no_noncanopy_removed(self):
        original = np.count_nonzero(CDSM)
        for pattern in ('square','east'):
            a,b = [removal(p,pattern) for p in (30,65)]
            self.assertEqual(a.sum(), (original*30+50)//100)
            self.assertTrue(np.all(~a|b))
            self.assertFalse(np.any(b & (CDSM==0)))
            self.assertTrue(np.array_equal(b,removal(65,pattern)))
            self.assertEqual(removal(100,pattern).sum(),original)
        self.assertFalse(np.array_equal(removal(30,'square'),removal(30,'east')))

    def test_noninteger_out_of_range_or_unknown_pattern_refused(self):
        for loss,pattern in [(True,'square'),(10.5,'square'),(-1,'square'),(101,'east'),(20,{}),(20,'missing')]:
            with self.subTest(loss=loss,pattern=pattern),self.assertRaises(ValueError):
                removal(loss,pattern)

    def test_passage_counts_are_crossings_not_net_change(self):
        r=impact([(0,0),(3,3),(70,0),(70,1)],[31,37,38,34],[33,39,37,34])
        self.assertEqual(r['total']['entered32'],4)
        self.assertEqual(r['total']['entered38'],4)
        self.assertEqual(r['total']['left38'],4)
        self.assertEqual(r['paths']['entered38'],0)

    def test_exported_warm_loss_grid_recreates_reported_areas_and_deltas(self):
        r = experiment('warm',30,'square')
        b,a = (r[k]['grid'] for k in ('before','after'))
        for threshold,key in ((32,'above'),(38,'severe')):
            self.assertEqual(r['after'][key], sum(v>=threshold for v in a)*CELL**2)
            self.assertEqual(r['before'][key], sum(v>=threshold for v in b)*CELL**2)
            self.assertEqual(r['impact']['total']['entered'+str(threshold)],
                             sum(x<threshold<=y for x,y in zip(b,a))*CELL**2)
        self.assertEqual(r['change'], [y-x for x,y in zip(b,a)])
        self.assertEqual(r['impact']['total']['warmer1'],sum(n>=1 for n in r['change'])*CELL**2)

    def test_actual_grid_baseline_and_loss(self):
        z=experiment('hot',0,'square')
        a=experiment('hot',30,'square')
        b=experiment('hot',30,'east')
        self.assertEqual(z['before'],z['after'])
        self.assertEqual(z['canopy']['removed'],0)
        self.assertEqual(z['impact']['total']['warmer1'],0)
        self.assertEqual(a['before'],b['before'])
        self.assertNotEqual(a['after']['grid'],b['after']['grid'])
        self.assertEqual(len(a['change']),len(POINTS))
        self.assertEqual(a['impact']['total']['area'],len(POINTS)*CELL**2)
        self.assertGreater(a['canopy']['removed'],0)
        self.assertGreater(a['impact']['total']['warmer1'],0)
