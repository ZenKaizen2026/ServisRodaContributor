import Link from "next/link";
import { ClipboardList, Kanban, Smartphone, Wrench } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UI_TEXT } from "@/lib/constants/ui-text";
import { isMockMode } from "@/lib/data";
import { DEMO_TRACKING_TOKENS } from "@/lib/data/mock-repository";

export default function HomePage() {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <main
      id="main-content"
      className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-4 py-10 sm:px-6"
    >
      <div className="mb-8 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-btn bg-primary text-white">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl text-balance">
            <span translate="no">{UI_TEXT.home.heading}</span>
          </h1>
          {isMockMode ? (
            <Badge variant="warning" className="ml-auto">
              {UI_TEXT.demoBadge}
            </Badge>
          ) : null}
        </div>
        <p className="max-w-2xl text-base text-gray-600 text-pretty">{UI_TEXT.home.subtitle}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-btn bg-teal-50 text-primary">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>{UI_TEXT.home.intakeCardTitle}</CardTitle>
            <CardDescription>{UI_TEXT.home.intakeCardDesc}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/intake" className={buttonVariants({ variant: "primary", className: "w-full" })}>
              {UI_TEXT.home.intakeCta}
            </Link>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-btn bg-blue-50 text-info">
              <Kanban className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>{UI_TEXT.home.boardCardTitle}</CardTitle>
            <CardDescription>{UI_TEXT.home.boardCardDesc}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Link href="/board" className={buttonVariants({ variant: "outline", className: "w-full" })}>
              {UI_TEXT.home.boardCta}
            </Link>
          </CardFooter>
        </Card>

        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-btn bg-amber-50 text-warning">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <CardTitle>{UI_TEXT.home.trackerCardTitle}</CardTitle>
            <CardDescription>{UI_TEXT.home.trackerCardDesc}</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <p className="text-xs text-gray-500">
              Token demo: <code translate="no">{DEMO_TRACKING_TOKENS.approvalPending}</code>
            </p>
          </CardContent>
          <CardFooter>
            <Link
              href={`/track/${DEMO_TRACKING_TOKENS.approvalPending}`}
              className={buttonVariants({ variant: "secondary", className: "w-full" })}
            >
              {UI_TEXT.home.trackerCta}
            </Link>
          </CardFooter>
        </Card>
      </div>

      {isDev ? (
        <div className="mt-8 flex items-center justify-between rounded-card border border-dashed border-gray-300 bg-surface px-4 py-3 text-sm">
          <span className="text-gray-600">Mode development aktif — tinjau seluruh komponen UI:</span>
          <Link href="/dev/ui" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {UI_TEXT.home.devUiCta}
          </Link>
        </div>
      ) : null}
    </main>
  );
}
