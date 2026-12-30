import unittest
from decision import strategy, spatial_diagnostics, audited

class DecisionUpgrade(unittest.TestCase):
    def test_spatial_thresholds_and_unrounded_mean(self):
        result=spatial_diagnostics([31.999,37.9,35,30],[32,38.1,36.2,29])
        self.assertEqual(result['newStrongHeatM2'],4)
        self.assertEqual(result['newVeryStrongHeatM2'],4)
        self.assertEqual(result['warmerBy1CM2'],4)
        base={w:{'grid':[30,30],'above':0,'severe':0,'mean':30} for w in ['hot','warm']}
        row={'cases':{w:{'grid':[30.001,30.001],'above':0,'severe':0,'mean':30} for w in ['hot','warm']}}
        audited(row,base)
        self.assertFalse(row['nonworsening'])

    def test_full_single_tree_carlton_search_matches_true_simulated_optimum(self):
        result=strategy(750,110,'mixed','heat',{})
        row=result['result'][result['best']]
        self.assertEqual(tuple(map(tuple,row['picks'])),((-34,-64,1),))
        self.assertEqual((row['cost'],row['water']),(750,110))
        self.assertEqual(result['evaluatedSingleTreeLayouts'],22)
        self.assertEqual(result['method'],'exhaustive-single-site')

if __name__=='__main__':unittest.main()
