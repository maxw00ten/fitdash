import { prisma } from "@/lib/db";
import Sidebar from "./Sidebar";

export default async function SidebarWrapper() {
  const profile = await prisma.userProfile.findFirst().catch(() => null);
  return <Sidebar displayName={profile?.displayName || undefined} />;
}
