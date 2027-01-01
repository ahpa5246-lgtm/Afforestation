"""Regression checks for the standalone archive replay harness."""
import runpy
import unittest
from datetime import datetime,timedelta,timezone
from pathlib import Path
audit=runpy.run_path(str(Path(__file__).with_name('replay-argyle-weather.py')))
class SourceTests(unittest.TestCase):
    def test_pinned_source_blobs(self):
        audit['verify_sources']()
    def test_condition_units_and_timestamp(self):
        ts=datetime.fromisoformat('2024-01-15T02:35:00+00:00')
        row={'device_id':'atmos41-32fc','time':ts.isoformat(),'airtemp':20,'relativehumidity':50,'windspeed':2,'solar':100,'vapourpressure':1.17,'atmosphericpressure':101}
        valid=audit['clean']([row],'2024-01-15')
        self.assertEqual(len(valid),1)
        spec=audit['case_from_row'](*valid[0],wind_multiplier=1.5)
        self.assertEqual(spec['wind'],3)
        modeltime=datetime.fromisoformat(spec['date'])+timedelta(hours=spec['hour'],seconds=30)
        self.assertEqual(modeltime.replace(tzinfo=timezone(timedelta(hours=10))).astimezone(timezone.utc),ts)
        with self.assertRaises(ValueError):audit['clean']([{**row,'vapourpressure':10}],'2024-01-15')
    def test_unrounded_nonworsening(self):
        result=audit['compare']((31.999,38.001),(32.,38.002))
        self.assertFalse(result['nonworsening'])
        self.assertEqual(result['newStrongHeatM2'],4)
if __name__=='__main__':unittest.main()
