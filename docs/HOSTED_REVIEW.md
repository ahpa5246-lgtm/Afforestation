# Hosted review
This is a password-protected temporary preview, not a production service. The
review branch and the main branch do not need to be merged. Use the dedicated
Dockerfile.preview with a 64-bit Linux container. Set
VERDANTIQ_REVIEW_PASSWORD in the host's secret store (at least 20 characters),
not in the repository. Visit the HTTPS service URL with username `review`.
The sign-in form is inside the site rather than in a browser popup. The same credentials issue a signed, HTTPS-only cookie for eight hours. The application listens on PORT, with a non-sensitive readiness check at
/healthz. Preview and solver share one worker, with bounded JSON input,
one active calculation, and a bounded minute-rate. The planting planner polls a background calculation so that its HTTPS request does not time out while solving multiple layouts. Identical requests reuse a running or recent successful job. Completed jobs expire and are not persistent across restarts. The web host must terminate
TLS before forwarding traffic. This is not a multi-user authentication system.

The map, modeled planting alternatives, the neural sketch and its independent
SOLWEIG run use the same code and data as the local review. The historical
municipal basemap retains its attribution. The hosted preview does not
redistribute live station readings. Use the linked original data providers
for current conditions. No alert or new forecast is implied.

For Render use its free web service only, with auto-deploy disabled.
Check current workspace usage and billing limits before enabling the service;
free compute is distinct from shared bandwidth and build quotas. The free
service may sleep when idle. Do not add a database or persistent disk.

The review build adds an authenticated browser test for incorrect and correct sign-in, the queued planting job, and the zero-planting outcome. The UI tests also exercise stale heat metrics, service recovery and focus management. Tests verify application behavior and simulator outputs, not the accuracy of real-world heat forecasts.
