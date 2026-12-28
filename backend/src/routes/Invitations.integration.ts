import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';

import {
  Errors,
  InvitationMessages,
  InvitationPolicy,
  UserMessages
} from '@/config';
import type { Invitation } from '@/domain/models';
import { InvitationRepository } from '@/infra/database';
import { PrismaClient } from '@/infra/database/PrismaClient';
import { InvitationService } from '@/services/invitation';
import { apiRequest, bearer, signIn } from '@/test/ApiClient';
import {
  createInvitation,
  createUser,
  FIXTURE_PASSWORD,
  MISSING_UUID
} from '@/test/Fixtures';
import { registerIntegrationHooks } from '@/test/IntegrationHooks';

const SIGN_UP_ROUTE = '/v1/user/create';
const ACCOUNT_ROUTE = '/v1/user';
const INVITATIONS_ROUTE = '/v1/invitations';

const NEW_USER = {
  firstName: 'Maria Clara',
  email: 'newcomer@ex3.app',
  password: 'onboarding-password',
  baseCurrency: 'USD'
};

const CONCURRENT_SIGN_UPS = 3;

const UNKNOWN_CODE = '0000-0000-0000-0000';

const PAST = new Date('2026-01-01T00:00:00Z');

const prismaClient = PrismaClient.getInstance();

const signInAs = async (email: string, isAdmin: boolean) => {
  const user = await createUser({ email, isAdmin });
  const accessToken = await signIn({ email, password: FIXTURE_PASSWORD });

  return { user, accessToken };
};

const signInAdmin = () => signInAs('admin@ex3.app', true);

const storedInvitation = (id: string) =>
  prismaClient.invitation.findUniqueOrThrow({ where: { id } });

describe('invitations', () => {
  let client: Awaited<ReturnType<typeof apiRequest>>;

  registerIntegrationHooks();

  before(async () => {
    client = await apiRequest();
  });

  const signUp = async (invitationCode?: unknown, email = NEW_USER.email) =>
    client.post(SIGN_UP_ROUTE).send({ ...NEW_USER, email, invitationCode });

  const assertCodeRefused = (res: Awaited<ReturnType<typeof signUp>>) => {
    assert.equal(res.status, Errors.VALIDATION.status);
    assert.deepEqual(res.body.details, [
      { path: 'invitationCode', message: InvitationMessages.INVALID_CODE }
    ]);
  };

  describe('sign-up', () => {
    it('spends the code on the account it creates', async () => {
      const invitation = await createInvitation();

      const res = await signUp(invitation.code);

      assert.equal(res.status, 201);

      const stored = await storedInvitation(invitation.id);

      assert.equal(stored.usedById, res.body.user.id);
      assert.ok(stored.usedAt);
    });

    it('accepts a code typed in lower case without its hyphens', async () => {
      const { code } = await createInvitation();

      const res = await signUp(code.toLowerCase().replaceAll('-', ''));

      assert.equal(res.status, 201);
    });

    it('refuses a missing, malformed, unknown, used or expired code alike, creating nothing', async () => {
      const used = await createInvitation({ usedAt: PAST });
      const expired = await createInvitation({ expiresAt: PAST });

      for (const code of [
        undefined,
        null,
        '',
        'not-a-code',
        UNKNOWN_CODE,
        used.code,
        expired.code
      ])
        assertCodeRefused(await signUp(code));

      assert.equal(await prismaClient.user.count(), 0);
      assert.equal(await prismaClient.portfolio.count(), 0);
    });

    it('does not tell whether an email is registered without a valid code', async () => {
      const { email } = await createUser();

      assertCodeRefused(await signUp(UNKNOWN_CODE, email));
    });

    it('leaves the code unspent when the email is already registered', async () => {
      const { email } = await createUser();
      const invitation = await createInvitation();

      const refused = await signUp(invitation.code, email);

      assert.equal(refused.status, Errors.CONFLICT.status);
      assert.equal(refused.body.message, UserMessages.ALREADY_EXISTS);
      assert.equal((await storedInvitation(invitation.id)).usedAt, null);
      assert.equal((await signUp(invitation.code)).status, 201);
    });

    it('creates exactly one account when a code is used concurrently', async (t) => {
      const { code } = await createInvitation();
      t.mock.method(
        InvitationRepository.getInstance(),
        'isRedeemable',
        async () => true
      );

      const responses = await Promise.all(
        Array.from({ length: CONCURRENT_SIGN_UPS }, (_, index) =>
          signUp(code, `newcomer-${index}@ex3.app`)
        )
      );
      const [created, ...refused] = responses.toSorted(
        (left, right) => left.status - right.status
      );

      assert.equal(created?.status, 201);
      refused.forEach(assertCodeRefused);
      assert.equal(await prismaClient.user.count(), 1);
      assert.equal(await prismaClient.portfolio.count(), 1);
    });
  });

  describe('administration', () => {
    it('issues a code that expires in 7 days, stored only as a digest, and lists it without the code', async () => {
      const { user, accessToken } = await signInAdmin();
      const requestedAt = Date.now();

      const res = await client.post(INVITATIONS_ROUTE).set(bearer(accessToken));

      assert.equal(res.status, 201);
      assert.equal(res.body.message, InvitationMessages.CREATED);

      const { code, invitation } = res.body;
      const lifetime = Date.parse(invitation.expiresAt) - requestedAt;

      assert.ok(lifetime >= InvitationPolicy.LIFETIME_MS);
      assert.ok(lifetime < InvitationPolicy.LIFETIME_MS + 60_000);
      assert.equal(invitation.status, 'PENDING');
      assert.ok(code.endsWith(invitation.codeHint));

      const stored = await storedInvitation(invitation.id);

      assert.equal(stored.issuedById, user.id);
      assert.ok(!JSON.stringify(stored).includes(code));

      const listed = await client
        .get(INVITATIONS_ROUTE)
        .set(bearer(accessToken));

      assert.equal(listed.status, 200);
      assert.deepEqual(listed.body, {
        items: [invitation],
        page: 1,
        pageSize: 10,
        total: 1,
        totalPages: 1
      });
      assert.equal((await signUp(code)).status, 201);
    });

    it('lists the newest first, with the status of each and who used it', async () => {
      const { accessToken } = await signInAdmin();
      const guest = await createUser({ email: 'guest@ex3.app' });
      await createInvitation({
        createdAt: new Date('2026-01-01T00:00:00Z'),
        usedAt: PAST,
        usedById: guest.id
      });
      await createInvitation({
        createdAt: new Date('2026-01-02T00:00:00Z'),
        expiresAt: PAST
      });
      await createInvitation({ createdAt: new Date('2026-01-03T00:00:00Z') });

      const res = await client.get(INVITATIONS_ROUTE).set(bearer(accessToken));

      assert.deepEqual(
        res.body.items.map(({ status, usedByEmail }: Invitation) => ({
          status,
          usedByEmail
        })),
        [
          { status: 'PENDING', usedByEmail: null },
          { status: 'EXPIRED', usedByEmail: null },
          { status: 'USED', usedByEmail: guest.email }
        ]
      );
    });

    it('revokes an unused invitation, whose code stops working', async () => {
      const { accessToken } = await signInAdmin();
      const { id, code } = await createInvitation();

      const res = await client
        .delete(`${INVITATIONS_ROUTE}/${id}`)
        .set(bearer(accessToken));

      assert.equal(res.status, 200);
      assert.equal(res.body.message, InvitationMessages.REVOKED);
      assertCodeRefused(await signUp(code));
    });

    it('refuses to revoke a used, missing or malformed invitation', async () => {
      const { accessToken } = await signInAdmin();
      const used = await createInvitation({ usedAt: PAST });

      for (const [id, status] of [
        [used.id, Errors.CONFLICT.status],
        [MISSING_UUID, Errors.NOT_FOUND.status],
        ['unknown-id', Errors.VALIDATION.status]
      ] as const) {
        const res = await client
          .delete(`${INVITATIONS_ROUTE}/${id}`)
          .set(bearer(accessToken));

        assert.equal(res.status, status, id);
      }

      assert.equal(await prismaClient.invitation.count(), 1);
    });

    it('forbids everything to a non-admin', async () => {
      const { accessToken } = await signInAs('holder@ex3.app', false);
      const { id } = await createInvitation();

      for (const res of [
        await client.get(INVITATIONS_ROUTE).set(bearer(accessToken)),
        await client.post(INVITATIONS_ROUTE).set(bearer(accessToken)),
        await client
          .delete(`${INVITATIONS_ROUTE}/${id}`)
          .set(bearer(accessToken))
      ])
        assert.equal(res.status, Errors.AUTHORIZATION.status);

      assert.equal(await prismaClient.invitation.count(), 1);
    });
  });

  it('issues a first code without an account', async () => {
    const { code, invitation } = await InvitationService.getInstance(
      InvitationRepository.getInstance()
    ).issue(null);

    assert.equal((await storedInvitation(invitation.id)).issuedById, null);
    assert.equal((await signUp(code)).status, 201);
  });

  it('deletes an account along with its unused invitations, keeping used ones spent', async () => {
    const { user, accessToken } = await signInAdmin();
    const guest = await createUser({ email: 'guest@ex3.app' });
    const redeemed = await createInvitation({
      usedAt: PAST,
      usedById: user.id
    });
    const issued = await createInvitation({
      issuedById: user.id,
      usedAt: PAST,
      usedById: guest.id
    });
    const pending = await createInvitation({ issuedById: user.id });

    const res = await client
      .delete(ACCOUNT_ROUTE)
      .set(bearer(accessToken))
      .send({ password: FIXTURE_PASSWORD });

    assert.equal(res.status, 200);

    const kept = await storedInvitation(redeemed.id);

    assert.equal(kept.usedById, null);
    assert.deepEqual(kept.usedAt, PAST);
    assert.equal((await storedInvitation(issued.id)).issuedById, null);
    assertCodeRefused(await signUp(redeemed.code));
    assertCodeRefused(await signUp(pending.code));
  });
});
