import { createHash, createHmac } from 'crypto';
import { sign, verify } from 'jsonwebtoken';

/**
 * MPC-926: the Probenbegleitschein is opened in a new browser tab through a
 * plain link, so that the browser shows and saves it under its real file name.
 * A link cannot carry the user's Authorization header, so the browser gets
 * this token as an HttpOnly cookie of that one order instead.
 *
 * The token only grants reading the PDF of one order of one user, for a
 * limited time. It is signed with a key of its own, derived from the JWT
 * secret, so it can never pass as a login token.
 *
 * It stays valid long enough for the browser to save the opened PDF: browsers
 * download it again from the link when the user saves it.
 */
const AUDIENCE = 'mibi-sample-sheet';
const KEY_PURPOSE = 'mibi:sample-sheet-link';
export const SAMPLE_SHEET_LINK_VALIDITY_MS = 30 * 60 * 1000;

// Parse object ids. Checked before an id becomes part of a cookie name.
const ORDER_ID_PATTERN = /^[A-Za-z0-9]{1,32}$/;

export function isOrderId(value: string): boolean {
    return ORDER_ID_PATTERN.test(value);
}

// The last segment of the address the PDF is opened under: the PDF's file
// name, made unique by the client when two open orders share a name.
export function isLinkName(value: string): boolean {
    return (
        value.length > 4 &&
        value.length <= 255 &&
        value.toLowerCase().endsWith('.pdf') &&
        // A single path segment: no separators, no control characters.
        ![...value].some(
            char => char === '/' || char === '\\' || char.charCodeAt(0) < 0x20
        )
    );
}

/**
 * One cookie per address, so PDFs of several orders can be open at once. The
 * address holds no order id, so the cookie is what tells the orders apart. It
 * is named after a hash of the address, as a name may contain characters a
 * cookie name may not.
 */
export function sampleSheetCookieName(linkName: string): string {
    const hash = createHash('sha256').update(linkName).digest('hex');
    return `mibi_sample_sheet_${hash.slice(0, 24)}`;
}

export interface SampleSheetLinkClaims {
    userId: string;
    orderId: string;
}

function linkKey(jwtSecret: string): Buffer {
    return createHmac('sha256', jwtSecret).update(KEY_PURPOSE).digest();
}

export function createSampleSheetLinkToken(
    jwtSecret: string,
    claims: SampleSheetLinkClaims
): string {
    return sign({ orderId: claims.orderId }, linkKey(jwtSecret), {
        algorithm: 'HS256',
        audience: AUDIENCE,
        subject: claims.userId,
        expiresIn: SAMPLE_SHEET_LINK_VALIDITY_MS / 1000
    });
}

/** Throws if the token is forged, expired or not a sample sheet link token. */
export function verifySampleSheetLinkToken(
    jwtSecret: string,
    token: string
): SampleSheetLinkClaims {
    const payload = verify(token, linkKey(jwtSecret), {
        algorithms: ['HS256'],
        audience: AUDIENCE
    });
    if (
        typeof payload === 'string' ||
        typeof payload.sub !== 'string' ||
        typeof payload['orderId'] !== 'string'
    ) {
        throw new Error('Malformed sample sheet link token');
    }
    return { userId: payload.sub, orderId: payload['orderId'] };
}
