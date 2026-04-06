const ST = 0xffff;
const PN = 0x8408;

function eatByte(crcVal: number, byte: number) {
  for (let i = 0; i < 8; i++) {
    const bit = byte & 1;
    const crcBit = crcVal & 1;

    crcVal = crcVal >>> 1;
    byte = byte >>> 1;

    if (bit !== crcBit) {
      crcVal = crcVal ^ PN;
    }
  }

  return crcVal;
}

function calculateCrc(buf: Buffer) {
  let crcVal = ST;

  for (let i = 0; i < buf.length; i++) {
    crcVal = eatByte(crcVal, buf[i] as number);
  }

  const crcBytes = Buffer.alloc(2);

  crcBytes.writeUInt16LE(~crcVal & ST);

  return crcBytes;
}

export default calculateCrc;

