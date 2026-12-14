import { z } from 'zod';
import { hex, missing, fail } from './shared.js';
export const paging = {
  cursor: hex.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
};
export const search = { ...paging, q: z.string().trim().max(80).optional() };
export function where(input, fields) {
  const filter = {};
  if (input.status) filter.status = input.status;
  if (input.q) filter.$or = fields.map((k) => ({ [k]: new RegExp(RegExp.escape(input.q), 'i') }));
  return filter;
}
export async function page(Model, filter, input, serialize) {
  if (input.cursor) filter._id = { $lt: input.cursor };
  const rows = await Model.find(filter)
    .sort({ _id: -1 })
    .limit(input.limit + 1);
  const more = rows.length > input.limit;
  if (more) rows.pop();
  return {
    items: await Promise.all(rows.map((row) => serialize(row))),
    page: { limit: input.limit, nextCursor: more ? rows.at(-1).id : null },
  };
}
// Every operation that can consume or release a seat writes the same business
// before inspecting occupancy. A concurrent winner forces a transaction retry.
export async function lock(ctx, id, t, status = 'active') {
  const b = await ctx.m.Business.findOneAndUpdate(
    { _id: id, status },
    { $inc: { revision: 1 } },
    { session: t, returnDocument: 'after' },
  );
  if (!b) missing();
  if (ctx.actor?.membership && ctx.actor.membership.businessId.equals(id)) {
    const live = await ctx.m.Membership.findOne({
      _id: ctx.actor.membership._id,
      userId: ctx.actor.user._id,
      businessId: b._id,
      status: 'active',
    }).session(t);
    if (
      !live ||
      !live.updatedAt ||
      live.updatedAt.getTime() !== ctx.actor.membership.updatedAt.getTime()
    )
      fail();
  }
  return b;
}
