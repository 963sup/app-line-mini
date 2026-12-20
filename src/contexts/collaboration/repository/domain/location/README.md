<a id="repository--location--地點定位--readme"></a>

# repository / location · Location positioning · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="位置解析--readme"></a>

## Location resolution · README

Start with sitePoint and distanceInKm in [location.ts](../../../domain/repository-location.model.ts).

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [read-location.ts](../../../application/repository-read-location.query.ts).

<a id="位置解析--architecture"></a>

### Location resolution · ARCHITECTURE

Transaction reads Repository settings → Resolve using sitePoint according to address rules; Resolve using sitePoint according to address rules → Calculate distance in kilometers; Calculate distance in kilometers (multiply by 1000 only once) → Send meters to Geofence.

[Address rules](../../../domain/repository-location-address.model.ts) · [Location functions](../../../domain/repository-location.model.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

- addressCenter null or undefined? (Yes) → Parse legacy address; addressCenter null or undefined? (No) → Parse only specified center; empty string does not fall back; Parse legacy address & parse only specified center; empty string does not fall back → Valid source coordinates?
- Valid source coordinates? (No) → Coordinates and distance missing, do not substitute zero; Valid source coordinates? (Yes) → Obtain latitude and longitude; Obtain latitude and longitude (valid observed point) → Calculate distance; same point is zero kilometers.
- Obtain latitude and longitude (missing valid observed point) → Distance missing.

[Responsibility boundary](#architecture) · [location.ts](../../../domain/repository-location.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/location/location.test.ts)

<a id="plan"></a>

<a id="施工順序"></a>

## Implementation sequence

<a id="位置解析--plan"></a>

### Location resolution · PLAN

Fix legacy format and center precedence cases → Verify all distance conversion callers; Verify all distance conversion callers → Compare geofence boundaries.

<a id="待核對"></a>

## Pending verification

- [ ] Verify distance results when an address lacks coordinates, including operation and test paths.

<a id="位置解析--todo"></a>

### Location resolution · TODO

- [ ] Compare absent center, empty string, identical coordinates, and legacy address format; verify historical evidence unchanged.
