# Google Maps

- **MUST** Validate input using the Core coordinate contract; distinguish latitude/longitude order, kilometers and meters. Never describe spherical straight-line distance as road distance or travel time.
- **MUST** Separate browser and server map keys; keep Static Maps server keys out of browser bundles, public responses and diagnostics.
- **MUST** Validate Static Maps image content types and platform warnings; preserve cancellation and private no-store behavior.
- **MUST** Share browser SDK loading lifecycle and allow retries after failure. SDK unavailability or failed geocoding cannot establish a confirmed location.

- **MUST** Bound each caller's SDK loading wait without claiming that a timed-out script or native library import was cancelled. Retain an unresolved shared attempt; retry only after definite initialization failure or a new document.
