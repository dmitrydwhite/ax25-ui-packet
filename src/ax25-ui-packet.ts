import calculateCrc from './utils/crc-calc.js';
import { Layer3Protocol, type Layer3ProtocolType } from './types/layer-3-protocol.js';
import Station, { type StationQ } from './types/station.js';
import { UIFrameWarningCode, type UIFrameWarning } from './types/ui-frame-warnings.js';

interface UIFrameProps {
    destination: StationQ;
    source: StationQ;
    repeaters?: StationQ[];
    payload: string | Buffer;
    layer3Protocol?: number;
    control?: number;
    fcs?: {
        received: Buffer;
        computed: Buffer;
    };
}

interface ParsedUIFrame extends UIFrameProps {
    destination: Station;
    source: Station;
    control: number;
    repeaters?: Station[];
}

const FLAG = 0x7e;
const ADDR_BYTE_LEN = 7;

function parseAddress(buf: Buffer | number[]) {
    const toParse = Array.isArray(buf) ? buf : Array.from(buf.subarray(0, ADDR_BYTE_LEN));

    if (buf.length !== ADDR_BYTE_LEN) {
        throw new Error(`parseAddress requires a Buffer of length ${ADDR_BYTE_LEN}!`);
    }

    // Shift the last byte right by 1 bit, and constrain it to a value between 0 - 15 inclusive:
    const ssid = ((toParse.pop() as number) >> 1) & 15;
    // Shift all the character bytes right by 1 bit and convert them to their ASCII string value
    const callsign = String.fromCharCode(...toParse.map(bc => bc >> 1)).trim();

    return new Station(callsign, ssid);
}

function parseAPRSMessage(payload: string): UIFrameProps {
    const [addressPortion] = payload.split(':');
    const [parsedSource, addrs] = (addressPortion as string).split('>');
    const [parsedDest, ...reps] = (addrs || '')?.split(',').map(z => z.trim().replace(/\*$/, ''));

    return {
        source: new Station(parsedSource || '').qObj,
        destination: new Station(parsedDest || '').qObj,
        repeaters: reps.map(r => new Station(r).qObj),
        payload,
    };
}

function parseUIFrame(buf: Buffer): ParsedUIFrame {
    let working = Array.from(buf);

    while (working[0] === FLAG) {
        working = working.slice(1);
    }

    while (working.slice(-1)[0] === FLAG) {
        working = working.slice(0, -1);
    }

    const ourFcsCalc = AX25UIFrame.crcCalc(Buffer.from(working.slice(0, -2)));

    // Find the byte position that indicates the end of the address block (the first ODD BYTE)
    const lastAddrPos = working.findIndex(b => b & 1) + 1;

    if (lastAddrPos < (ADDR_BYTE_LEN * 2) || lastAddrPos % ADDR_BYTE_LEN !== 0) {
        throw new Error('Could not parse AX.25 addresses from Buffer!');
    }

    const addresses: Station[] = [];
    let addressBytes = working.slice(0, lastAddrPos);

    working = working.slice(lastAddrPos);

    while (addressBytes.length) {
        addresses.push(parseAddress(addressBytes.slice(0, ADDR_BYTE_LEN)));
        addressBytes = addressBytes.slice(ADDR_BYTE_LEN);
    }

    const [destination, source, ...repeaters] = addresses;
    const [control, pid] = working.slice(0, 2);

    working = working.slice(2);

    const fcs = {
        received: Buffer.from(working.slice(-2)),
        computed: ourFcsCalc,
    };
    const payload = Buffer.from(working.slice(0, -2))

    return {
        destination: destination as Station,
        source: source as Station,
        repeaters,
        payload,
        fcs,
        control: control as number,
        layer3Protocol: pid as number,
    };
}

/**
 * AX25UIFrame
 *
 * Representation of an AX.25 Unnumbered Information (UI) frame.
 *
 * This class encapsulates parsing, validation, construction, and serialization
 * of AX.25 UI frames, including address encoding, PID handling, payload limits,
 * and Frame Check Sequence (CRC) calculation.
 *
 * AX.25 UI frames are connectionless and typically structured as:
 *   Flag, Address Block, Control (0x03), PID, Information, FCS, Flag
 *
 * Responsibilities:
 * - Parse raw AX.25 frame buffers into structured Station-based addresses
 * - Validate payload length and FCS correctness (via warnings)
 * - Build binary AX.25 UI frames with correct CRC
 * - Support reply construction and digipeater path manipulation
 *
 * This class does not implement link-layer state machines, framing, or
 * bit-level HDLC processing; it assumes complete frames are provided.
 */
export class AX25UIFrame {
    static parse(buf: Buffer) {
        return new AX25UIFrame(parseUIFrame(buf));
    }

    static crcCalc(frame: Buffer): Buffer {
        return calculateCrc(frame);
    }

    static matchCrc(fcs1: Buffer, fcs2: Buffer): boolean {
        if (fcs1.length !== fcs2.length) {
            return false;
        }

        for (let i = 0; i < fcs1.length; i++) {
            if (fcs1[i] !== fcs2[i]) {
                return false;
            }
        }

        return true;
    }

    static wrapAPRS(buf: Buffer | string) {
        return new AX25UIFrame(parseAPRSMessage(typeof buf === 'string' ? buf : buf.toString()));
    }

    static ControlByte = 0x03;

    private _destAdd: Station;
    private _srcAdd: Station;
    private _repeaters: Station[];
    private _l3p: Layer3ProtocolType;
    private _warn: UIFrameWarning[];

    payload: string | Buffer;

    constructor(frameProps: UIFrameProps) {
        const { destination, source, repeaters, layer3Protocol, payload, fcs, control } = frameProps;

        this._destAdd = new Station(destination.callsign, destination.ssid);
        this._srcAdd = new Station(source.callsign, source.ssid);
        this._repeaters = repeaters?.map(r => new Station(r.callsign, r.ssid)) || [];
        this._l3p = layer3Protocol && Object.values(Layer3Protocol).includes(layer3Protocol as Layer3ProtocolType)
            ? layer3Protocol as Layer3ProtocolType
            : Layer3Protocol.NO_LAYER_3_PROTOCOL;
        this.payload = payload;
        this._warn = [];

        if (this.payload.length > 256) {
            this._warn.push({
                type: UIFrameWarningCode.LONG_PAYLOAD,
                expected: 256,
                received: this.payload.length,
            });
        }

        if (fcs && !!fcs.computed.compare(fcs.received)) {
            this._warn.push({
                type: UIFrameWarningCode.FCS_MISMATCH,
                expected: fcs.computed.readUInt16BE(),
                received: fcs.received.readUInt16BE(),
            });
        }

        if (control && control !== AX25UIFrame.ControlByte) {
            this._warn.push({
                type: UIFrameWarningCode.CONTROL_B_MISMATCH,
                expected: AX25UIFrame.ControlByte,
                received: control,
                message: `Parsed frame contains control byte 0x${control.toString(16)} which is unexpected for a UI frame`,
            });
        }
    }

    get destinationAddress(): Station {
        return this._destAdd;
    }

    set destinationAddress(station: Station | string) {
        if (typeof station === 'string') {
            this._destAdd = new Station(station);
        } else {
            this._destAdd = station;
        }
    }

    get sourceAddress(): Station {
        return this._srcAdd;
    }

    get layer3Protocol() {
        return this._l3p;
    }

    set layer3Protocol(num: Layer3ProtocolType) {
        this._l3p = (num & 255) as Layer3ProtocolType;
    }

    get repeaters(): Station[] {
        return this._repeaters;
    }

    set repeaters(reps: (Station | string)[]) {
        this._repeaters = reps.map(rep => typeof rep === 'string' ? new Station(rep) : rep);
    }

    appendRepeater(rep: Station | string) {
        this._repeaters.push(typeof rep === 'string' ? new Station(rep) : rep);

        return this._repeaters;
    }

    removeRepeater(rep: Station | string) {
        const toRemove = typeof rep === 'string' ? new Station(rep) : rep;

        this._repeaters = this._repeaters.filter(stn => {
            return stn.fqValue !== toRemove.fqValue;
        });

        return this._repeaters;
    }

    private addressBlock() {
        const addresses = [this.destinationAddress, this.sourceAddress, ...this.repeaters];

        return Buffer.concat(addresses.map((addr, i) => addr.ax25Encoded(i === (addresses.length - 1))));
    }

    private calculate(): [Buffer, Buffer] {
        const frame = Buffer.concat([
            this.addressBlock(),
            Buffer.from([AX25UIFrame.ControlByte]),
            Buffer.from([this._l3p]),
            Buffer.from(this.payload),
        ]);
        const fcs = AX25UIFrame.crcCalc(frame);

        return [frame, fcs];
    }

    build(withFlags = false) {
        const frame = Buffer.concat(this.calculate());

        return withFlags ? Buffer.concat([Buffer.alloc(1, FLAG), frame, Buffer.alloc(1, FLAG)]) : frame;
    }

    toJSON() {
        return {
            destinationAddress: this.destinationAddress.fqValue,
            sourceAddress: this.sourceAddress.fqValue,
            repeaters: this.repeaters.map(stn => stn.fqValue),
            payload: this.payload.toString('utf8'),
            layer3Protocol: this.layer3Protocol,
            controlByte: AX25UIFrame.ControlByte,
            fcs: this.calculate()[1].readUInt16LE(),
            warnings: this._warn,
        };
    }
}
