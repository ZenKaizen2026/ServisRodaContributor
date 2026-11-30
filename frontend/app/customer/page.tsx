import type { Metadata } from "next";
import { CustomerPortal } from "@/components/customer/CustomerPortal";

export const metadata: Metadata = {
  title: "Customer Portal — ServisRoda",
  description:
    "Browse nearby workshops, request a service, track your bookings, and review your vehicle details in the ServisRoda customer portal.",
};

export default function CustomerPortalPage() {
  return <CustomerPortal />;
}
