export const Layer3Protocol = {
    ISO_8208: 0x01,
    COMPRESSED_TCPIP_VAN_JACOBSEN: 0x06,
    UNCOMPRESSED_TCPIP_VAN_JACOBSEN: 0x07,
    SEGMENTATION_FRAGMENT: 0x08,
    TEXNET_FRAGMENT: 0xc3,
    LINK_QUALITY_PROTOCOL: 0xc4,
    APPLETALK: 0xca,
    APPLETALK_ARP: 0xcb,
    ARPA_INTERNET_PROTOCOL: 0xcc,
    ARPA_ADDRES_RESOLUTION_PROTOCOL: 0xcd,
    FLEXNET: 0xce,
    NETROM: 0xcf,
    NO_LAYER_3_PROTOCOL: 0xf0,
} as const;

export type Layer3ProtocolType = (typeof Layer3Protocol)[keyof typeof Layer3Protocol];
export type Layer3ProtocolName = keyof typeof Layer3Protocol;
