# Hosted review
This is a hosted demo, not a production service. The
review branch and the main branch do not need to be merged. Use the dedicated
Dockerfile.preview with a 64-bit Linux container. For a shareable demo, set
`VERDANTIQ_PUBLIC_ACCESS=1` in the host configuration and redeploy. Guests can
open the HTTPS link directly and run simulations without an account or session
cookie. Old `/login` links redirect to the demo; search indexing remains disabled.
Do not enter private data into the shared demo.

Without that exact setting, the default is password-protected review. Set
`VERDANTIQ_REVIEW_PASSWORD` in the host's secret store (at least 20 characters),
not in the repository. The username is `review`, and a successful sign-in
issues a signed HTTPS-only cookie for eight hours.
The application listens on PORT, with a non-sensitive readiness check at
/healthz. Preview and solver share one worker, with bounded JSON input,
one active calculation, and a bounded minute-rate. The planting planner polls a background calculation so that its HTTPS request does not time out while solving multiple layouts. Identical requests reuse a running or recent successful job. Completed jobs expire and are not persistent across restarts. The web host must terminate
TLS before forwarding traffic. This is not a multi-user authentication system.

The map, modeled planting alternatives, the neural sketch and its independent
SOLWEIG run use the same code and data as the local review. The historical
municipal basemap retains its attribution. In **Observe**, the hosted preview
shows the City of Melbourne CC BY 4.0 sensor feed for Swanston Street, and
separately shows weather forecasts from MET Norway (Open-Meteo fallback)
and regional CAMS global PM₂.₅/PM₁₀ via Open-Meteo. MET wind is converted
from m/s to km/h. The compact global forecast is cached for at least three hours. The CAMS grid is approximately 45 km, not a map of Carlton streets.
Each row has its own validity time and stale/unavailable state; observations
are not replaced by model estimates. The server shares a 15-minute fetch
cache and never sends a visitor's location to either provider.
Only fixed Carlton coordinates are requested. The free Open-Meteo endpoint
is for this noncommercial preview, not commercial rollout. No alert, health
rating or planting impact is inferred from any feed; consult EPA AirWatch.

For Render use its free web service only, with auto-deploy disabled.
Check current workspace usage and billing limits before enabling the service;
free compute is distinct from shared bandwidth and build quotas. The free
service may sleep when idle. Do not add a database or persistent disk.

The review build adds an authenticated browser test for incorrect and correct sign-in, the queued planting job, and the zero-planting outcome. The UI tests also exercise stale heat metrics, service recovery and focus management. Tests verify application behavior and simulator outputs, not the accuracy of real-world heat forecasts.

**Scenic motion.** City model → Orbit, Park, Street or Lygon can display procedural
grass blades, modeled tree crowns and illustrative flocks of articulated golden wings with embers. Grass
roots are outside the mapped footpaths and paved road surfaces. The local
gust field is visual, not observed or predicted wind, and the figures are fantasy effects, not wildlife observations. Layers → Landscape motion disables it; reduced
motion starts with a static landscape. Motion is suspended in hidden views,
heat overlays, the holographic survey, the analytical grid, and Photomesh.
Vegetation animation does not feed the shadow raster or SOLWEIG calculations.

Orbit exposes the wind at district scale using moving ribbons and canopy/grass
shading. Loose grass fragments use advection along the same direction; embers
use damped launch spread, a downwind drift, gravity and opacity decay. This is
scenic physics at an illustrative scale, not CFD. Decorative outer road
visualization stops at the terrain edge without clipping the source data.
Read the [scenic sources and attribution](SCENIC_EFFECTS.md).

The City model applies compact, locally hosted photographic material maps and
illustrative façade/roof joinery. Public street-furniture positions are from
a separate municipal inventory. For the distinction between measured geometry,
mapped points and representative renderings see [scenic sources](SCENIC_EFFECTS.md).
