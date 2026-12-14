import { z } from 'zod';
import {
  random,
  digest,
  pick,
  activeInvite,
  invalid,
  conflict,
  insert,
  audit,
  transaction,
  hash,
  missing,
  fail,
  until,
  email,
  mobile,
  text,
  pair,
  matches,
  otp,
  clearAuth,
  keyed,
} from './shared.js';
import { deliver, issueOtp, verifyOtp, consumeGrant, requireDelivery } from './email.js';
import { page, where, lock, search } from './directory.js';
export const contact = { fullName: text(), mobile, email };
export const profile = {
  businessName: text(150),
  businessType: text(80),
  address: z.strictObject({
    line1: text(180),
    line2: text(180, 1).optional(),
    city: text(80),
    state: text(80),
    pin: z.string().regex(/^[1-9]\d{5}$/),
  }),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/)
    .optional(),
};
export const limit = z.number().int().min(0).max(10000);
export const reason = z.strictObject({ reason: text(300, 3) });
const request = z.strictObject({ ...contact, ...profile });
const token = z.string().regex(/^[\w-]{43}$/);
const proof = z.strictObject({ token });
const newPassword = z.strictObject({ token, ...pair }).refine(matches);
const consent = z.strictObject({ token, consent: z.literal(true) });
const businessFields = Object.keys(profile);
const identity = (v) => ({
  fullName: v.fullName,
  normalizedEmail: v.email,
  normalizedMobile: v.mobile,
});
const view = (r) => ({
  id: r.id,
  email: r.normalizedEmail,
  mobile: r.normalizedMobile,
  ...pick(r, [...businessFields, 'fullName', 'status', 'reviewedAt', 'reviewReason', 'createdAt']),
});
export const invitationView = (i) => ({
  id: i.id,
  email: i.normalizedEmail,
  ...pick(i, ['fullName', 'purpose', 'role', 'expiresAt', 'consumedAt', 'revokedAt']),
});
export async function requestAccess(ctx, input) {
  await ctx.m.AccessRequest.create({ ...identity(input), ...pick(input, businessFields) });
  return { submitted: true };
}
export async function newInvite(ctx, data, t) {
  const token = random();
  const invitation = await insert(
    ctx.m.Invitation,
    {
      ...data,
      tokenDigest: digest(token),
      invitedBy: ctx.actor.user._id,
      expiresAt: until(ctx.c.INVITATION_EXPIRES_IN_HOURS * 3600),
    },
    t,
  );
  await audit(ctx, 'invitation.created', 'Invitation', invitation._id, t, invitation.businessId);
  return { invitation, token };
}
export async function sendInvite(ctx, { invitation: i, token }) {
  const accepted = await deliver(
    ctx,
    i.normalizedEmail,
    i.purpose,
    `Open this single-use invitation within ${ctx.c.INVITATION_EXPIRES_IN_HOURS} hours:\n${ctx.c.APP_PUBLIC_URL}/activate#${token}`,
  );
  if (!accepted) await audit(ctx, 'email.failed', 'Invitation', i._id, undefined, i.businessId);
  return {
    businessId: String(i.businessId),
    invitation: invitationView(i),
    delivery: accepted ? 'accepted' : 'unavailable',
  };
}
export async function approve(ctx, input, direct = false) {
  const result = await transaction(ctx, async (t) => {
    let data;
    if (direct) data = { ...identity(input), ...pick(input, businessFields) };
    else {
      data = await ctx.m.AccessRequest.findOneAndUpdate(
        { _id: ctx.id, status: 'pending' },
        { $set: { status: 'approved', reviewedBy: ctx.actor.user._id, reviewedAt: new Date() } },
        { session: t },
      );
      if (!data) conflict();
    }
    const business = await insert(
      ctx.m.Business,
      {
        ...pick(data, businessFields),
        contactEmail: data.normalizedEmail,
        contactMobile: data.normalizedMobile,
        staffLimit: input.staffLimit ?? ctx.c.DEFAULT_BUSINESS_STAFF_LIMIT,
        approvedBy: ctx.actor.user._id,
        approvedAt: new Date(),
      },
      t,
    );
    if (!direct) {
      await ctx.m.AccessRequest.updateOne(
        { _id: data._id },
        { $set: { businessId: business._id } },
        { session: t },
      );
      await audit(ctx, 'request.approved', 'AccessRequest', data._id, t, business._id);
    }
    return newInvite(
      ctx,
      {
        ...pick(data, ['fullName', 'normalizedEmail', 'normalizedMobile']),
        purpose: 'business',
        role: 'owner',
        businessId: business._id,
      },
      t,
    );
  });
  return sendInvite(ctx, result);
}
async function reject(ctx, { reason }) {
  return transaction(ctx, async (t) => {
    const request = await ctx.m.AccessRequest.findOneAndUpdate(
      { _id: ctx.id, status: 'pending' },
      {
        $set: {
          status: 'rejected',
          reviewedBy: ctx.actor.user._id,
          reviewedAt: new Date(),
          reviewReason: reason,
        },
      },
      { session: t },
    );
    if (!request) conflict();
    await audit(ctx, 'request.rejected', 'AccessRequest', request._id, t);
    return { rejected: true };
  });
}
export async function manageInvite(ctx, resend = false, staff = false) {
  const result = await transaction(ctx, async (t) => {
    const filter = {
      _id: ctx.id,
      consumedAt: null,
      revokedAt: null,
      ...(staff
        ? { purpose: 'staff', businessId: ctx.actor.membership.businessId }
        : { purpose: 'business' }),
    };
    const i = await ctx.m.Invitation.findOne(filter).session(t);
    if (!i) missing();
    await lock(ctx, i.businessId, t, staff ? 'active' : 'pending_activation');
    const changes = resend
      ? { expiresAt: until(ctx.c.INVITATION_EXPIRES_IN_HOURS * 3600) }
      : { revokedAt: new Date() };
    const token = random();
    if (resend) changes.tokenDigest = digest(token);
    const invitation = await ctx.m.Invitation.findOneAndUpdate(
      filter,
      { $set: changes },
      { session: t, returnDocument: 'after' },
    );
    if (!invitation) conflict();
    await ctx.m.OtpChallenge.deleteOne({ invitationId: i._id }, { session: t });
    if (!staff && !resend)
      await ctx.m.Business.updateOne(
        { _id: i.businessId, status: 'pending_activation' },
        { $set: { status: 'archived' } },
        { session: t },
      );
    await audit(
      ctx,
      resend ? 'invitation.resent' : 'invitation.revoked',
      'Invitation',
      i._id,
      t,
      i.businessId,
    );
    return { invitation, token };
  });
  return resend ? sendInvite(ctx, result) : { revoked: true };
}
async function invitation(ctx, { token }) {
  const i = await ctx.m.Invitation.findOne({
    tokenDigest: digest(token),
    ...activeInvite(),
  }).select('+tokenDigest');
  if (!i) invalid();
  const business = await ctx.m.Business.findOne({
    _id: i.businessId,
    status: i.purpose === 'business' ? 'pending_activation' : 'active',
  });
  if (!business) invalid();
  return { i, business };
}
const flow = (i) => ({
  binding: 'invitation:' + i.id + ':' + i.tokenDigest,
  purpose: 'invitation',
  invitationId: i._id,
  to: i.normalizedEmail,
});
async function validate(ctx, input) {
  const { i, business } = await invitation(ctx, input);
  return {
    businessName: business.businessName,
    role: i.role,
    fullName: i.fullName,
    email: i.normalizedEmail.replace(/^(.).*@/, '$1•••@'),
  };
}
async function verify(ctx, input) {
  const { i } = await invitation(ctx, input);
  await verifyOtp(ctx, { ...flow(i), code: input.code });
  const exists = await ctx.m.User.exists({ normalizedEmail: i.normalizedEmail });
  return {
    verified: true,
    existing: !!exists,
    fullName: i.fullName,
    email: i.normalizedEmail,
    mobile: i.normalizedMobile,
  };
}
export async function activate(ctx, input) {
  const passwordHash = input.consent ? undefined : await hash(ctx.c, input.password);
  await transaction(ctx, async (t) => {
    const i = await ctx.m.Invitation.findOneAndUpdate(
      { tokenDigest: digest(input.token), ...activeInvite() },
      { $set: { consumedAt: new Date() } },
      { session: t },
    ).select('+tokenDigest');
    if (!i) invalid();
    const business = await lock(
      ctx,
      i.businessId,
      t,
      i.purpose === 'business' ? 'pending_activation' : 'active',
    );
    await consumeGrant(ctx, 'invitation', t, {
      binding: flow(i).binding,
      invitationId: i._id,
      recipientDigest: keyed(ctx.c, 'recipient', i.normalizedEmail),
    });
    let user;
    if (input.consent) {
      if (!ctx.actor || ctx.actor.user.accountType !== 'dealer') fail();
      user = await ctx.m.User.findOneAndUpdate(
        {
          _id: ctx.actor.user._id,
          accountType: 'dealer',
          normalizedMobile: i.normalizedMobile,
          normalizedEmail: i.normalizedEmail,
          status: 'active',
          authVersion: ctx.actor.session.version,
          emailVerifiedAt: { $ne: null },
        },
        { $set: { updatedAt: new Date() } },
        { session: t },
      );
      if (!user) fail();
      // Acceptance ends the consenting session. Switching workspaces requires a fresh login.
      const ended = await ctx.m.Session.updateOne(
        {
          _id: ctx.actor.session._id,
          userId: user._id,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { revokedAt: new Date(), revocationReason: 'membership_added' } },
        { session: t },
      );
      if (!ended.modifiedCount) fail();
      await audit(ctx, 'session.revoked', 'Session', ctx.actor.session._id, t);
    } else {
      if (ctx.actor) conflict();
      user = await insert(
        ctx.m.User,
        {
          ...pick(i, ['fullName', 'normalizedEmail', 'normalizedMobile']),
          accountType: 'dealer',
          passwordHash,
          emailVerifiedAt: new Date(),
          passwordChangedAt: new Date(),
        },
        t,
      );
    }
    if (i.purpose === 'business') {
      if (i.role !== 'owner') fail();
      await ctx.m.Business.updateOne(
        { _id: business._id, status: 'pending_activation' },
        { $set: { ownerId: user._id, status: 'active' } },
        { session: t },
      );
    } else if (i.role === 'owner') fail();
    const member = await insert(
      ctx.m.Membership,
      {
        businessId: i.businessId,
        userId: user._id,
        role: i.role,
        invitedBy: i.invitedBy,
        status: 'active',
      },
      t,
    );
    await audit(ctx, 'account.activated', 'Membership', member._id, t, i.businessId);
  });
  clearAuth(ctx);
  return { activated: true };
}
export function onboardingRoutes(route) {
  const post = (...args) => route('post', ...args);
  post('/access-requests', request, null, requestAccess, 'public', true);
  post('/invitations/validate', proof, null, validate, 'activate');
  post(
    '/invitations/request-otp',
    proof,
    null,
    async (x, b) => requireDelivery(await issueOtp(x, flow((await invitation(x, b)).i))),
    'otp',
  );
  post('/invitations/verify-otp', proof.extend({ code: otp }), null, verify, 'verify');
  post('/invitations/activate', z.union([newPassword, consent]), null, activate, 'activate');
  const guard = 'platform.business.approve';
  route(
    'get',
    '/admin/access-requests',
    z.strictObject({
      ...search,
      status: z.enum(['pending', 'approved', 'rejected', 'withdrawn']).optional(),
    }),
    guard,
    (x, b) =>
      page(
        x.m.AccessRequest,
        where(b, ['fullName', 'businessName', 'normalizedEmail', 'normalizedMobile']),
        b,
        view,
      ),
  );
  route('get', '/admin/access-requests/:id', null, guard, async (x) =>
    view((await x.m.AccessRequest.findById(x.id)) || missing()),
  );
  post(
    '/admin/access-requests/:id/approve',
    z.strictObject({ staffLimit: limit.optional() }),
    guard,
    approve,
  );
  post('/admin/access-requests/:id/reject', reason, guard, reject);
  post(
    '/admin/businesses/invite',
    request.extend({ staffLimit: limit.optional() }),
    'platform.business.invite',
    (x, b) => approve(x, b, true),
    null,
    true,
  );
  for (const op of ['revoke', 'resend'])
    post('/admin/invitations/:id/' + op, null, 'platform.business.invite', (x) =>
      manageInvite(x, op === 'resend'),
    );
}
