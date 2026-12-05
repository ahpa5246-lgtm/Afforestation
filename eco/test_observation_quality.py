"""Replay source failures without treating them as field measurements."""
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from observations import STATION, Monitor, air_record, current, weather_record

UTC = timezone.utc
NOW = datetime(2026,12,5,10,0,tzinfo=UTC)

def air(value, at, coords=None):
    return {"pm25":value,"received_at":at,"device_id":STATION,
            "sensorlocation":"Example sensor","latlong":coords if coords is not None else {"lat":-37.8,"lon":144.96}}

def weather(at):
    return {"wmo":95936,"air_temp":20,"rel_hum":52,"wind_spd_kmh":0,"aifstime_utc":at}

class RecordQuality(unittest.TestCase):
    def test_air_ignores_invalid_rows_and_future_clocks_and_selects_newest_valid(self):
        rows=[None,air(3,'2026-12-05T08:42:00+00:00'),air(2,'not a timestamp'),
              air(0,'2026-12-05T09:45:00+00:00'),air(5,'2026-12-05T12:45:00+00:00'),
              air(6,'2026-12-05T09:59:00+00:00',{'lat':999,'lon':144.96}),
              air(5,'2026-12-05T09:58:00')]
        r=air_record({'results':rows},NOW)
        self.assertEqual(r['pm25'],0)
        self.assertEqual(r['at'],'2026-12-05T09:45:00+00:00')
        self.assertEqual(current(r,NOW,15*60)['state'],'recent')
        self.assertEqual(current(r,NOW,14*60)['state'],'stale')

    def test_weather_ignores_malformed_row_and_future_even_when_list_unsorted(self):
        rows=[weather('20261205074000'),weather('bad-timestamp'),weather('20261205101600'),weather('20261205095700')]
        r=weather_record({'observations':{'data':rows}},NOW)
        self.assertEqual(r['wind'],0)
        self.assertEqual(r['at'],'2026-12-05T09:57:00+00:00')

    def test_provider_rollback_does_not_overwrite_newer_cached_timestamp(self):
        m=Monitor(refresh_seconds=0)
        earlier=air(8,'2026-12-04T09:40:00+00:00')
        later=air(7,'2026-12-04T09:50:00+00:00')
        call_count=0
        def fake(url):
            nonlocal call_count
            if 'microclimate' in url:
                call_count+=1
                return {'results':[later if call_count==1 else earlier]}
            return {'observations':{'data':[weather('20261204095000')]}}
        with patch('observations.fetch',side_effect=fake):
            b,a=m.read(),m.read()
        self.assertEqual(b['air']['pm25'],7)
        self.assertEqual(a['air']['pm25'],7)
        self.assertTrue(a['air']['feedError'])
        self.assertFalse(a['weather']['feedError'])

    def test_no_valid_sensor_fails_closed(self):
        with self.assertRaises(ValueError):
            air_record({'results':[air(0,'2026-12-05T22:30:00+00:00')]},NOW)
