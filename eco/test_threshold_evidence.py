import unittest
from decision import audited

W=('hot','warm')
def cells(grid):
    return dict(grid=grid,mean=round(sum(grid)/len(grid),2),above=sum(x>=32 for x in grid)*4,severe=sum(x>=38 for x in grid)*4)
def case(before,after):
    baseline={w:cells(before) for w in W}
    row={'picks':((0,0,0),),'cases':{w:cells(after) for w in W}}
    audited(row,baseline)
    return row['heatEvidence']
class ThresholdEvidence(unittest.TestCase):
    def test_baseline_has_no_threshold_exposure(self):
        e=case([30,30],[29.999,30])
        self.assertEqual(e['classification'],'baseline-no-threshold-exposure')
        self.assertFalse(e['anyThresholdRelief'])
        self.assertEqual(e['cases']['hot']['strong']['state'],'baseline-zero')
        self.assertAlmostEqual(e['cases']['hot']['meanChangeC'],-.0005)
    def test_mean_only_has_no_threshold_relief(self):
        e=case([35,39],[34.998,38.999])
        self.assertEqual(e['classification'],'mean-only')
        self.assertEqual(e['cases']['hot']['strong']['state'],'unchanged')
        self.assertEqual(e['cases']['hot']['veryStrong']['state'],'unchanged')
    def test_threshold_reduced_and_remaining_count_preserved(self):
        e=case([35,39],[31,38.1])
        self.assertEqual(e['classification'],'threshold-relief')
        self.assertEqual(e['cases']['hot']['strong'],{'baselineM2':8,'planM2':4,'reliefM2':4,'state':'reduced'})
        self.assertEqual(e['cases']['hot']['veryStrong']['state'],'unchanged')
    def test_zero_threshold_increase_is_not_acceptable(self):
        e=case([31.999,30],[32,29])
        self.assertEqual(e['classification'],'worsened')
        self.assertEqual(e['cases']['hot']['strong']['state'],'increased')
        self.assertEqual(e['cases']['hot']['strong']['baselineM2'],0)
    def test_identical_positive_baseline_has_no_relief(self):
        e=case([33,30],[33,30])
        self.assertEqual(e['classification'],'no-modeled-relief')
if __name__=='__main__':unittest.main()
