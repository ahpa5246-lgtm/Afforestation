"""Exercise the actual local HTTP entrypoint, not its internal solver directly.
Build dist/ then run: PYTHONPATH=eco python research/check-threshold-http.py
Optional argument saves the response for the funded scenario to a local file.
No external feeds are started: the HTTP server is loopback/test-only.
"""
import json
import sys
import threading
import urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
from serve import Service

with ThreadingHTTPServer(('127.0.0.1', 0), Service) as server:
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with urllib.request.urlopen(base + '/') as r:
            assert b'Highest model rank' in r.read()
        with urllib.request.urlopen(base + '/api/capabilities') as r:
            assert json.load(r)['solweig']
        for budget, water in [(750, 110), (2, 110)]:
            body = json.dumps(dict(budget=budget, water=water, profile='mixed',
                                   focus='heat', proposals={})).encode()
            req = urllib.request.Request(base + '/api/strategy', data=body,
                                         headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req, timeout=120) as response:
                assert response.status == 200
                data = json.load(response)
            best = data['result'][data['best']]
            assert data['selectionBasis']['kind'] == 'model-ranking-only'
            assert not data['selectionBasis']['plantingApproval']
            assert not data['selectionBasis']['fieldBenefitEstablished']
            if budget == 750:
                assert data['method'] == 'exhaustive-single-site'
                assert data['best'] == 'exact' and len(best['picks']) == 1
                assert data['affordableSingleTreeOptions'] == 22
                assert best['heatEvidence']['classification'] == 'threshold-relief'
                assert best['heatEvidence']['cases']['hot']['veryStrong']['reliefM2'] == 112
                assert 'model ranking' in data['why']
                if len(sys.argv)>1:
                    Path(sys.argv[1]).write_text(json.dumps(data))
            else:
                assert data['affordableSingleTreeOptions'] == 0
                assert data['best'] == 'existing' and best['cost'] == best['water'] == 0
                assert best['heatEvidence']['classification'] == 'no-modeled-relief'
                assert 'Zero trees fit' in data['why']
            print('PASS HTTP', budget, data['best'], best['heatEvidence']['classification'])
    finally:
        server.shutdown()
        thread.join(timeout=5)
