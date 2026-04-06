export const UIFrameWarningCode = {
    LONG_PAYLOAD: 'LONG_PAYLOAD',
    FCS_MISMATCH: 'FCS_MISMATCH',
    CONTROL_B_MISMATCH: 'CONTROL_B_MISMATCH',
} as const;

export type UIFrameWarningCodeType = (typeof UIFrameWarningCode)[keyof typeof UIFrameWarningCode];

export interface UIFrameWarning {
    type: UIFrameWarningCodeType
    expected: string | number;
    received: string | number;
    message?: string;
}
