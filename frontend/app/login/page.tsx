import type { Metadata } from "next";
import { CustomerLogin } from "@/components/customer/CustomerLogin";

export const metadata: Metadata = {
  title: "Customer Sign In — ServisRoda",
  description:
    "Sign in to manage your vehicle bookings, revisit service history, and follow every workshop request with ServisRoda.",
};

export default function CustomerLoginPage() {
  return <CustomerLogin />;
}
