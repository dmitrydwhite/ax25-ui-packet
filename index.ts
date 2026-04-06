import { AX25UIFrame } from './src/ax25-ui-packet.js';
import {
  Station,
  type SSID,
  type StationQ,
  type fullyQualifiedStationValue,
} from './src/types/station.js';
import {
  Layer3Protocol,
  type Layer3ProtocolName,
  type Layer3ProtocolType,
} from './src/types/layer-3-protocol.js';
import {
  UIFrameWarningCode,
  type UIFrameWarning,
  type UIFrameWarningCodeType,
} from './src/types/ui-frame-warnings.js';

export default AX25UIFrame;

export {
  AX25UIFrame,
  Station,
  Layer3Protocol,
  UIFrameWarningCode,
};

export type {
  StationQ,
  SSID,
  fullyQualifiedStationValue,
  Layer3ProtocolType,
  Layer3ProtocolName,
  UIFrameWarning,
  UIFrameWarningCodeType,
};
