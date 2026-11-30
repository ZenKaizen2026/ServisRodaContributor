import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const metadata: Metadata = {
  title: "ServisRoda Admin — Operations Console",
  description:
    "Sketsa awal Admin Dashboard ServisRoda untuk manajemen permintaan servis, bengkel, pelanggan, jadwal, laporan, dan staf.",
};

export default function AdminDashboardPage() {
  return <AdminConsole />;
}
