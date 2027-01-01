import unittest
from compare_tmrt_layouts import compare_algorithms
class SearchTests(unittest.TestCase):
    def test_exact_wins_and_reports_greedy_trap(self):
        groups=[(0,),(1,),(2,),(3,)]
        score={(0,):10.,(1,):9.,(2,):8.,(3,):7.,(0,1):11.,(0,2):12.,(0,3):12.,(1,2):13.,(1,3):14.,(2,3):20.}
        result=compare_algorithms(groups,list(k for k in score if len(k)==2),lambda picks:score[picks])
        self.assertEqual(result['exact']['picks'],(2,3))
        self.assertEqual(result['staticGreedy']['picks'],(0,1))
        self.assertEqual(result['dynamicGreedy']['picks'],(0,2))
        self.assertEqual(result['hillClimb']['picks'],(2,3))
        self.assertEqual(result['exact']['score'],20.)
        self.assertLessEqual(result['hillClimb']['uniqueLayoutsEvaluated'],result['exact']['uniqueLayoutsEvaluated']+len(groups))
    def test_spacing_and_count(self):
        groups=[(0,),(1,),(2,)]
        result=compare_algorithms(groups,[(0,2),(1,2)],lambda picks:sum(picks)+1)
        for r in result.values():self.assertIn(r['picks'],[(0,2),(1,2)])
if __name__=='__main__':unittest.main()
