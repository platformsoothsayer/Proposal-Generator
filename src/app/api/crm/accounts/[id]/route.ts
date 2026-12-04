import { getCrmAdapter } from "@/lib/crm";

export async function GET(_req: Request, ctx: RouteContext<"/api/crm/accounts/[id]">) {
  const { id } = await ctx.params;
  const crm = getCrmAdapter();
  const account = await crm.getAccount(id);
  if (!account) return Response.json({ error: `Account ${id} not found` }, { status: 404 });
  return Response.json({ adapter: crm.name, value: account });
}
