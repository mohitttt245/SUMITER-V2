import { z } from 'zod';
import { effective, grants } from './permissions.js';
import {
  profile,
  contact,
  reason,
  limit,
  invitationView,
  newInvite,
  sendInvite,
  manageInvite,
} from './onboarding.js';
import { pick, audit, transaction, fail, conflict, missing, activeInvite } from './shared.js';
import { lock, page, search, where, paging } from './directory.js';
import { revoke } from './sessions.js';
const seatRole = { $in: ['manager', 'sales_staff'] };
async function seats(ctx, b, t) {
  const active = await ctx.m.Membership.countDocuments({
    businessId: b._id,
    status: 'active',
    role: seatRole,
  }).session(t);
  const reserved = await ctx.m.Invitation.countDocuments({
    businessId: b._id,
    purpose: 'staff',
    ...activeInvite(),
  }).session(t);
  return {
    active,
    reserved,
    limit: b.staffLimit,
    available: Math.max(0, b.staffLimit - active - reserved),
    overLimit: active + reserved > b.staffLimit,
  };
}
async function requireSeat(x, b, t) {
  if (!(await seats(x, b, t)).available) fail(409, 'STAFF_LIMIT', 'No staff seats are available.');
}
const view = (b) => ({
  id: b.id,
  ...pick(b, [
    ...Object.keys(profile),
    'contactEmail',
    'contactMobile',
    'staffLimit',
    'status',
    'approvedAt',
  ]),
});
async function details(x) {
  const b = (await x.m.Business.findById(x.id)) || missing();
  const invitation =
    b.status === 'pending_activation' &&
    (await x.m.Invitation.findOne({
      businessId: b._id,
      purpose: 'business',
      consumedAt: null,
      revokedAt: null,
    }));
  return {
    ...view(b),
    seats: await seats(x, b),
    invitation: invitation ? invitationView(invitation) : undefined,
    suspensionReason: b.suspensionReason,
  };
}
async function status(x, { reason }, suspend) {
  return transaction(x, async (t) => {
    const b = await lock(x, x.id, t, suspend ? 'active' : 'suspended');
    const status = suspend ? 'suspended' : 'active';
    const patch = suspend
      ? {
          $set: {
            status,
            suspensionReason: reason,
            suspendedBy: x.actor.user._id,
            suspendedAt: new Date(),
          },
        }
      : { $set: { status }, $unset: { suspendedBy: 1, suspendedAt: 1, suspensionReason: 1 } };
    patch.$set.statusReason = reason;
    await x.m.Business.updateOne({ _id: b._id }, patch, { session: t });
    if (suspend) await revoke(x, { businessId: b._id }, 'business_suspended', t);
    await audit(
      x,
      suspend ? 'business.suspended' : 'business.reactivated',
      'Business',
      b._id,
      t,
      b._id,
    );
    return { status };
  });
}
async function adjust(x, { staffLimit }) {
  return transaction(x, async (t) => {
    const b = await x.m.Business.findOneAndUpdate(
      { _id: x.id, status: { $ne: 'archived' } },
      { $set: { staffLimit }, $inc: { revision: 1 } },
      { session: t, returnDocument: 'after' },
    );
    if (!b) missing();
    await audit(x, 'business.limit', 'Business', b._id, t, b._id, { limit: staffLimit });
    return seats(x, b, t);
  });
}
async function update(x, fields) {
  return transaction(x, async (t) => {
    const b = await lock(x, x.actor.membership.businessId, t);
    const updated = await x.m.Business.findOneAndUpdate(
      { _id: b._id, status: 'active' },
      { $set: fields },
      { session: t, returnDocument: 'after', runValidators: true },
    );
    await audit(x, 'profile.changed', 'Business', b._id, t);
    return view(updated);
  });
}
async function invite(x, b) {
  const result = await transaction(x, async (t) => {
    const business = await lock(x, x.actor.membership.businessId, t);
    await requireSeat(x, business, t);
    const match = { $or: [{ normalizedEmail: b.email }, { normalizedMobile: b.mobile }] };
    const pending = await x.m.Invitation.exists({
      businessId: business._id,
      ...activeInvite(),
      ...match,
    }).session(t);
    if (pending) conflict();
    const existing = await x.m.User.find(match).select('_id').session(t);
    if (
      await x.m.Membership.exists({
        businessId: business._id,
        userId: { $in: existing.map((v) => v._id) },
      }).session(t)
    )
      conflict();
    return newInvite(
      x,
      {
        purpose: 'staff',
        businessId: business._id,
        role: b.role,
        fullName: b.fullName,
        normalizedEmail: b.email,
        normalizedMobile: b.mobile,
      },
      t,
    );
  });
  return sendInvite(x, result);
}
async function staff(x, input) {
  const businessId = x.actor.membership.businessId;
  const result = await page(x.m.Membership, { businessId }, input, async (member) => {
    const u = await x.m.User.findById(member.userId).select('fullName normalizedEmail');
    return {
      id: member.id,
      fullName: u.fullName,
      email: u.normalizedEmail,
      role: member.role,
      status: member.status,
      permissions: effective(member),
      allowed: grants[member.role].filter((k) => x.permissions.includes(k)),
    };
  });
  return { ...result, seats: await seats(x, x.actor.business) };
}
async function change(x, input, op) {
  return transaction(x, async (t) => {
    const b = await lock(x, x.actor.membership.businessId, t);
    const filter = {
      _id: x.id,
      businessId: b._id,
      role: seatRole,
      userId: { $ne: x.actor.user._id },
    };
    const target = await x.m.Membership.findOne(filter).session(t);
    if (!target) missing();
    let changes;
    if (op === 'permissions') {
      if (
        input.permissions.some(
          (k) => !grants[target.role].includes(k) || !x.permissions.includes(k),
        )
      )
        fail();
      changes = { permissions: [...new Set(input.permissions)] };
    } else {
      if (op === 'reactivate') {
        if (target.status !== 'suspended') conflict();
        await requireSeat(x, b, t);
      } else {
        if (target.status !== 'active') conflict();
        await revoke(x, { businessId: b._id, membershipId: target._id }, 'membership_suspended', t);
      }
      changes = { statusReason: input.reason, status: op === 'suspend' ? 'suspended' : 'active' };
    }
    await x.m.Membership.updateOne(filter, { $set: changes }, { session: t });
    await audit(x, 'staff.' + op, 'Membership', target._id, t);
    return { updated: true };
  });
}
// A global account suspension is reserved for the platform staff administrator.
// Ordinary dealer staff operations always target one membership instead.
async function accountStatus(ctx, { reason }, suspend) {
  return transaction(ctx, async (t) => {
    const account = await ctx.m.User.findOneAndUpdate(
      {
        _id: ctx.id,
        platformRole: { $ne: 'super_admin' },
        status: suspend ? 'active' : 'suspended',
      },
      {
        $inc: { authVersion: 1 },
        $set: { statusReason: reason, status: suspend ? 'suspended' : 'active' },
        $unset: { mfaNonce: 1 },
      },
      { session: t },
    );
    if (!account) missing();
    await revoke(ctx, { userId: account._id }, 'account_status_changed', t);
    await audit(ctx, suspend ? 'account.suspended' : 'account.reactivated', 'User', account._id, t);
    return { updated: true };
  });
}
export function businessRoutes(route) {
  const get = (p, ...args) => route('get', p, ...args);
  const staffRead = 'business.staff.read';
  get(
    '/admin/businesses',
    z.strictObject({
      ...search,
      status: z.enum(['pending_activation', 'active', 'archived', 'suspended']).optional(),
    }),
    'platform.business.read',
    (x, b) =>
      page(x.m.Business, where(b, ['businessName', 'contactEmail', 'contactMobile']), b, view),
  );
  get('/admin/businesses/:id', null, 'platform.business.read', details);
  route(
    'patch',
    '/admin/businesses/:id/staff-limit',
    z.strictObject({ staffLimit: limit }),
    'platform.business.staff_limit.update',
    adjust,
  );
  for (const op of ['suspend', 'reactivate']) {
    route('post', '/admin/accounts/:id/' + op, reason, 'platform.staff.manage', (x, b) =>
      accountStatus(x, b, op === 'suspend'),
    );
    route('post', '/admin/businesses/:id/' + op, reason, 'platform.business.suspend', (x, b) =>
      status(x, b, op === 'suspend'),
    );
    route('post', '/business/staff/:id/' + op, reason, 'business.staff.manage', (x, b) =>
      change(x, b, op),
    );
  }
  get('/business/profile', null, 'business.profile.read', (x) => view(x.actor.business));
  route(
    'patch',
    '/business/profile',
    z
      .strictObject(profile)
      .partial()
      .refine((b) => Object.keys(b).length > 0),
    'business.profile.update',
    update,
  );
  get('/business/staff', z.strictObject(paging), staffRead, staff);
  get('/business/invitations', z.strictObject(paging), 'business.staff.manage', (x, b) =>
    page(
      x.m.Invitation,
      {
        businessId: x.actor.membership.businessId,
        purpose: 'staff',
        consumedAt: null,
        revokedAt: null,
      },
      b,
      invitationView,
    ),
  );
  route(
    'post',
    '/business/staff/invite',
    z.strictObject({ ...contact, role: z.enum(['manager', 'sales_staff']) }),
    'business.staff.invite',
    invite,
    'public',
    true,
  );
  route(
    'patch',
    '/business/staff/:id/permissions',
    z.strictObject({ permissions: z.array(z.string().max(80)).max(30) }),
    'business.staff.manage',
    (x, b) => change(x, b, 'permissions'),
  );
  route('post', '/business/invitations/:id/revoke', null, 'business.staff.manage', (x) =>
    manageInvite(x, false, true),
  );
}
