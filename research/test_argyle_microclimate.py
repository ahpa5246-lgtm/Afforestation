import unittest
from analyze_argyle_microclimate import DEVICES,pair_rows,analyse

def records(minute=4):
    return [{"device_id":i,"time":f"2024-01-15T00:{minute:02}:00Z",
             "temperature":25+k*.1,"humidity":60} for k,i in enumerate(DEVICES)]

class Microclimate(unittest.TestCase):
    def test_timezone_and_complete_matching(self):
        rows,q=pair_rows(records())
        self.assertEqual(rows[0][0].hour,11) # Jan daylight saving: UTC+11
        self.assertEqual(q["matched_all_four_within_10_min"],1)
        self.assertEqual(q["matched_within_5_min"],1)
    def test_not_imputed_and_no_excessive_time_span(self):
        a=records(); a[-1]["time"]="2024-01-15T00:20:00Z"
        self.assertEqual(pair_rows(a)[1]["matched_all_four_within_10_min"],0)
        self.assertEqual(pair_rows(records()[:-1])[1]["matched_all_four_within_10_min"],0)
    def test_range_duplicate_and_different_month(self):
        a=records(); a[0]["humidity"]=120
        self.assertEqual(pair_rows(a)[1]["excluded"],{"range or missing":1})
        b=records(); b.append(dict(b[0],time="2024-01-15T00:09:00Z",temperature=50))
        r,q=pair_rows(b);self.assertEqual(q["duplicate_hour_records"],1)
        self.assertEqual(r[0][1][list(DEVICES)[0]],25)
        out=analyse(records())
        self.assertEqual(out["groups"]["month1_day"]["hours"],1)
        self.assertEqual(out["groups"]["month2_day"]["hours"],0)
        self.assertFalse(out["policy"]["causalSpeciesEffect"])
if __name__=="__main__": unittest.main()
