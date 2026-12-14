import { fail } from './shared.js';
const platform = [
  'business.read',
  'business.approve',
  'business.invite',
  'business.suspend',
  'business.staff_limit.update',
].map((p) => 'platform.' + p);
const basic = [
  'profile.read',
  'customer.read',
  'customer.write',
  'product.read',
  'quotation.create',
].map((p) => 'business.' + p);
const manager = [...basic, 'business.staff.read', 'business.order.create', 'business.report.read'];
export const grants = {
  super_admin: [...platform, 'platform.staff.manage', 'platform.audit.read'],
  operations_admin: platform,
  catalogue_manager: [],
  support_agent: [],
  owner: [
    ...manager,
    'business.profile.update',
    'business.staff.invite',
    'business.staff.manage',
    'business.cost.read',
    'business.margin.manage',
  ],
  manager,
  sales_staff: basic,
};
export function effective(member) {
  const allowed = grants[member.role] ?? [];
  return member.role === 'owner' || member.permissions == null
    ? allowed
    : allowed.filter((k) => member.permissions.includes(k));
}
export function authorize(ctx, required) {
  const { user, session, membership, business } = ctx.actor;
  const platform = user.accountType === 'platform';
  if (platform) {
    if (!session.mfaVerifiedAt || membership || session.scope !== 'platform') fail();
    ctx.permissions = (grants[user.platformRole] || []).filter((k) => k.startsWith('platform.'));
  } else {
    if (
      !membership ||
      membership.status !== 'active' ||
      !business ||
      business.status !== 'active' ||
      !membership.businessId.equals(business._id) ||
      session.scope !== 'dealer'
    )
      fail();
    ctx.permissions = effective(membership).filter((k) => k.startsWith('business.'));
  }
  if (!required || required === 'user') return;
  if (!ctx.permissions.includes(required)) fail();
}
