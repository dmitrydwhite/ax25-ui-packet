export type SSID = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;
export type fullyQualifiedStationValue = `${string}-${SSID}`;

/**
 * Station
 *
 * Represents a single AX.25 station address (callsign + SSID).
 *
 * In AX.25, each address occupies 7 bytes in the address field:
 *   - 6 bytes of callsign characters (ASCII, left-shifted 1 bit)
 *   - 1 byte containing the SSID and control bits
 *
 * This class enforces AX.25 address constraints, provides normalized
 * string representations, and implements correct AX.25 address-field
 * encoding via ax25Encoded().
 *
 * Station instances are used as destination, source, and digipeater
 * addresses in AX25UIFrame.
 */
export class Station {
    private _callsign: string;
    private _ssid: SSID;
    private _value: string;

    constructor(stationName: string | StationQ, ssid?: number) {
        stationName = typeof stationName === 'string' ? stationName : `${stationName.callsign}${stationName.ssid ? '_' + stationName.ssid : ''}`;

        const [callsign, ssidS] = stationName.split('-');
        const ssidN = Number(ssidS || ssid || 0);

        if (!callsign) {
            throw new Error(`Could not parse "${stationName}" into a valid station`);
        }

        if (callsign.length > 6) {
            throw new Error(`Station callsign cannot be more than 6 characters (got ${callsign})`);
        }

        this._callsign = callsign;

        if (!Number.isInteger(ssidN) || ssidN > 15 || ssidN < 0) {
            throw new Error(`Station SSID must be between 0 and 15 (got ${ssidN})`);
        }

        this._ssid = ssidN as SSID;

        this._value = `${this._callsign}${this._ssid ? `-${this._ssid}` : ''}`;
    }

    // Human-readable form (SSID 0 omitted)
    get value() {
        return this._value;
    }

    // Fully-qualified AX.25 identity (SSID always present)
    get fqValue(): fullyQualifiedStationValue {
        return `${this.callsign}-${this.ssid || 0}`;
    }

    get length() {
        return this._value.length;
    }

    get callsign() {
        return this._callsign;
    }

    set callsign(callsign: string) {
        if (!callsign || callsign.length > 6) {
            throw new Error(`Callsign must be between 1 and 6 characters (got ${callsign})`);
        }

        this._callsign = callsign;
    }

    get ssid(): SSID {
        return this._ssid;
    }

    get qObj(): { callsign: string; ssid?: number } {
        const result = { callsign: this._callsign };

        return this._ssid ? {
            ...result,
            ssid: this._ssid
        } : result;
    }

    set ssid(num: number | string) {
        const numVal = Number(num);

        if (!Number.isInteger(numVal) || numVal < 0 || numVal > 15) {
            throw new Error(`Invalid SSID value: ${num}`);
        }

        this._ssid = numVal as SSID;
    }

    /** Encode as a 7-byte AX.25 address field entry */
    ax25Encoded(final = false, repeated = false) {
        const bitMask = 0x60 | (repeated ? 0x80 : 0) | (final ? 1 : 0);
        let asciiValue = this.callsign;

        while (asciiValue.length < 6) {
            asciiValue += ' ';
        }

        return Buffer.from(
            asciiValue
                .split('')
                .map(c => c.charCodeAt(0) << 1)
                .concat((this.ssid << 1) | bitMask)
        );
    }
}

export interface StationQ {
    callsign: string;
    ssid?: number;
}

export default Station;
