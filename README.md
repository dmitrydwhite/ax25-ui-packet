# ax25-ui-packet

Parse and build **AX.25 Unnumbered Information (UI)** frames in Node.js: addresses (callsign + SSID), PID, payload, and Frame Check Sequence (FCS). Useful for APRS and other connectionless AX.25 over packet radio.

This package does not perform HDLC bit stuffing or full link-layer framing; it works on complete frame buffers (optionally wrapped in `0x7e` flags).

## Install

```bash
npm install ax25-ui-packet
```

Requires **Node.js 18+** (ESM).

## Usage

```ts
import AX25UIFrame, {
  Station,
  Layer3Protocol,
} from 'ax25-ui-packet';

const frame = new AX25UIFrame({
  destination: { callsign: 'APRS' },
  source: { callsign: 'N0CALL', ssid: 1 },
  payload: ':N0CALL :Hello',
  layer3Protocol: Layer3Protocol.NO_LAYER_3_PROTOCOL,
});

const bytes = frame.build(true); // includes 0x7e flags

const roundTrip = AX25UIFrame.parse(bytes);
```

Default export and named export `AX25UIFrame` are the same class. Also exported: `Station`, `Layer3Protocol`, `UIFrameWarningCode`, and related TypeScript types.

## API

See source JSDoc on `AX25UIFrame` and `Station` for details. Main entry points:

- **`AX25UIFrame.parse(buf)`** — parse a raw UI frame `Buffer`
- **`AX25UIFrame.wrapAPRS(text)`** — build from an APRS-style `SOURCE>DEST,PATH:…` line
- **`frame.build(withFlags?)`** — serialize to `Buffer`
- **`Station`** — AX.25 address encoding (`CALL` / `CALL-SSID`)

## Develop

```bash
npm install
npm run build
```

`dist/` is emitted by `tsc` and is what gets published (see `files` in `package.json`).

## License

MIT
