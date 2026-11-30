import type { Metadata } from "next";
import { AdminLoginPortal } from "@/components/admin/AdminLoginPortal";

export const metadata: Metadata = {
  title: "Admin Login — ServisRoda Operations Console",
  description:
    "Portal masuk admin operasional ServisRoda untuk mengelola permintaan servis, bengkel, jadwal, laporan, dan staf.",
};

export default function AdminLoginPage() {
  return <AdminLoginPortal />;
}
