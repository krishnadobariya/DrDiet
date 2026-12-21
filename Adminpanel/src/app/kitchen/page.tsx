import { handleGetKitchen } from "@/controllers/kitchen.controller";
import { KitchenView } from "@/views/KitchenView";

export const dynamic = "force-dynamic";

export default async function KitchenPage() {
  const initialData = await handleGetKitchen(null, null);
  return <KitchenView initialData={initialData} />;
}
