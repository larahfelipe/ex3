import jwt, { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { z } from 'zod';

import { AuthenticationError } from '@/errors';

/**
 * Pinned on signing and on verification (RFC 8725 §3.1): the token header must
 * never choose the algorithm its own signature is checked with.
 */
const SIGNING_ALGORITHM = 'HS256';

const AccessTokenClaimsSchema = z.object({
  sub: z.string().min(1),
  sessionVersion: z.number().int().nonnegative()
});

export type AccessTokenClaims = z.infer<typeof AccessTokenClaimsSchema>;

export class Jwt {
  private static INSTANCE: Jwt;
  private readonly secret: string;
  private readonly expirationSeconds: number;

  private constructor(secret: string, expirationSeconds: number) {
    this.secret = secret;
    this.expirationSeconds = expirationSeconds;
  }

  static getInstance(secret: string, expirationSeconds: number) {
    if (!Jwt.INSTANCE) Jwt.INSTANCE = new Jwt(secret, expirationSeconds);

    return Jwt.INSTANCE;
  }

  async encrypt({ sub, sessionVersion }: AccessTokenClaims) {
    return jwt.sign({ sessionVersion }, this.secret, {
      algorithm: SIGNING_ALGORITHM,
      subject: sub,
      expiresIn: this.expirationSeconds
    });
  }

  async decrypt(cipherText: string): Promise<AccessTokenClaims> {
    const claims = AccessTokenClaimsSchema.safeParse(this.verify(cipherText));

    if (!claims.success) throw new AuthenticationError('Invalid access token');

    return claims.data;
  }

  /**
   * Whether this secret signed the token, expired or not. It lets a rate limit
   * that runs before authentication key a budget by session only for a session
   * the API issued; authentication still decides whether it is accepted.
   */
  isSignedHere(cipherText: string) {
    try {
      jwt.verify(cipherText, this.secret, {
        algorithms: [SIGNING_ALGORITHM],
        ignoreExpiration: true
      });

      return true;
    } catch (e) {
      if (e instanceof JsonWebTokenError) return false;

      throw e;
    }
  }

  private verify(cipherText: string) {
    try {
      return jwt.verify(cipherText, this.secret, {
        algorithms: [SIGNING_ALGORITHM]
      });
    } catch (e) {
      if (e instanceof TokenExpiredError)
        throw new AuthenticationError('Access token expired');

      if (e instanceof JsonWebTokenError)
        throw new AuthenticationError('Invalid access token');

      throw e;
    }
  }
}
