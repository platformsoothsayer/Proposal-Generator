import { getCrmAdapter } from "@/lib/crm";

export async function GET(_req: Request, ctx: RouteContext<"/api/crm/accounts/[id]/installed-base">) {
  const { id } = await ctx.params;
  const crm = getCrmAdapter();
  return Response.json({ adapter: crm.name, value: await crm.getInstalledBase(id) });
}
