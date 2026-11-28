import Link from "next/link";
import { ArrowLeft, Kanban } from "lucide-react";
import { IntakeForm } from "@/components/mechanic/IntakeForm";
import { buttonVariants } from "@/components/ui/button";
import {
  DEMO_MECHANIC_ID,
  DEMO_WORKSHOP_ID,
  DEMO_WORKSHOP_NAME,
} from "@/lib/data/mock-repository";

// TODO: tanya tim soal PIN untuk akses /intake dan /board tanpa login.
export default function IntakePage() {
  return (
    <main id="main-content" className="mx-auto min-h-screen max-w-2xl px-4 py-6 sm:px-6">
      <nav aria-label="Navigasi halaman intake" className="mb-4 flex items-center justify-between gap-2">
        <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Beranda</span>
        </Link>
        <Link href="/board" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <Kanban className="h-4 w-4" aria-hidden="true" />
          <span>Papan Antrian</span>
        </Link>
      </nav>

      <IntakeForm
        workshopId={DEMO_WORKSHOP_ID}
        mechanicId={DEMO_MECHANIC_ID}
        workshopName={DEMO_WORKSHOP_NAME}
      />
    </main>
  );
}
