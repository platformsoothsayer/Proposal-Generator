import { getCrmAdapter } from "@/lib/crm";

export async function GET() {
  const crm = getCrmAdapter();
  return Response.json({ adapter: crm.name, value: await crm.listOpportunities() });
}
