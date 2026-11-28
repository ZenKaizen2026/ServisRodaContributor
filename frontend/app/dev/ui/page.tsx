import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Timeline, type TimelineItem } from "@/components/ui/timeline";
import { formatLicensePlate, formatRupiah } from "@/lib/utils/formatters";
import type { TicketStatus } from "@/types/database";

const ALL_STATUSES: TicketStatus[] = [
  "ANTRE",
  "DIKERJAKAN",
  "MENUNGGU_SPAREPART",
  "MENUNGGU_APPROVAL_BIAYA",
  "SELESAI",
  "DIAMBIL",
  "DIBATALKAN",
];

const SAMPLE_TIMELINE: TimelineItem[] = [
  {
    status: "ANTRE",
    label: "Antre",
    completed: true,
    time: "2026-11-28T01:15:00.000Z",
    description: "Tiket masuk antrean bengkel",
  },
  {
    status: "DIKERJAKAN",
    label: "Dikerjakan",
    completed: false,
    isCurrent: true,
    time: "2026-11-28T01:30:00.000Z",
    description: "Mekanik sedang memeriksa rem depan",
  },
  {
    status: "SELESAI",
    label: "Selesai",
    completed: false,
    time: null,
  },
  {
    status: "DIAMBIL",
    label: "Diambil",
    completed: false,
    time: null,
  },
];

export default function DevUiShowcasePage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Galeri Design System ServisRoda</h1>
          <p className="text-sm text-gray-600">
            Halaman inspeksi komponen UI (hanya tersedia di mode development).
          </p>
        </div>
        <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
          Kembali ke Beranda
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Badge Status Tiket (Kontras WCAG AA)</CardTitle>
          <CardDescription>
            Seluruh 7 status dari MODUL 3 & warna MODUL 4 bagian 2.2 dengan teks kontras aman.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {ALL_STATUSES.map((status) => (
            <StatusBadge key={status} status={status} size="lg" />
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tombol & Target Sentuh Minimal 44×44px</CardTitle>
          <CardDescription>Varian tombol utama dan badge umum.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="success">Setuju</Button>
            <Button variant="warning">Menunggu</Button>
            <Button variant="danger">Tolak</Button>
            <Button variant="ghost">Ghost</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="default">Default</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="error">Error</Badge>
            <Badge variant="info">Info</Badge>
            <Badge variant="neutral">Neutral</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Input, Form & Formatter</CardTitle>
          <CardDescription>
            Contoh format plat {formatLicensePlate("b 1234 abc")} dan biaya {formatRupiah(150000)}.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="demo-plate" className="block text-sm font-medium text-gray-800">
              Plat Nomor
            </label>
            <Input id="demo-plate" name="demo_plate" placeholder="B 1234 ABC…" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="demo-error" className="block text-sm font-medium text-gray-800">
              Contoh Error State
            </label>
            <Input
              id="demo-error"
              name="demo_error"
              hasError
              defaultValue="123"
              aria-describedby="demo-error-msg"
            />
            <p id="demo-error-msg" className="text-xs font-medium text-error">
              Format input belum valid.
            </p>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="demo-note" className="block text-sm font-medium text-gray-800">
              Keluhan Singkat
            </label>
            <Textarea id="demo-note" name="demo_note" placeholder="Ganti oli & cek rem…" />
          </div>
        </CardContent>
        <CardFooter>
          <span className="text-xs text-gray-500">Radius 8px–12px, shadow lembut.</span>
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Timeline Progres Servis</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline items={SAMPLE_TIMELINE} />
        </CardContent>
      </Card>
    </main>
  );
}
