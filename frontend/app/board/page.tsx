import { KanbanBoard } from "@/components/board/KanbanBoard";
import { DEMO_WORKSHOP_ID, DEMO_WORKSHOP_NAME } from "@/lib/data/mock-repository";

// TODO: tanya tim soal PIN untuk akses /intake dan /board tanpa login.
export default function BoardPage() {
  return (
    <main id="main-content" className="mx-auto min-h-screen max-w-[1440px] px-4 py-5 sm:px-6">
      <KanbanBoard workshopId={DEMO_WORKSHOP_ID} workshopName={DEMO_WORKSHOP_NAME} />
    </main>
  );
}
