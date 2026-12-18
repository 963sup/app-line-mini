# Google Maps

- **MUST** Validate input using the Core coordinate contract; distinguish latitude/longitude order, kilometers and meters. Never describe spherical straight-line distance as road distance or travel time.
- **MUST** Separate browser and server map keys; keep Static Maps server keys out of browser bundles, public responses and diagnostics.
- **MUST** Validate Static Maps image content types and platform warnings; preserve cancellation and private no-store behavior.
- **MUST** Share browser SDK loading across callers and bound each caller’s wait. A timeout does not prove script or native import cancellation. Retain unresolved attempts and allow retry only after definite initialization failure or in a new document. SDK unavailability or failed geocoding cannot confirm a location.
