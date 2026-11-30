import type { PreviewSessionProfile } from "@/components/customer/trial-data";

const DEFAULT_VEHICLE = {
  label: "2019 Honda Civic",
  details: [
    { label: "Vehicle type", value: "Sedan" },
    { label: "Fuel type", value: "Petrol" },
    { label: "Preferred service", value: "Routine service" },
  ],
};

interface PortalProfileProps {
  previewProfile?: PreviewSessionProfile | null;
  onLogout?: () => void;
}

export function PortalProfile({ previewProfile, onLogout }: PortalProfileProps) {
  const driverName = previewProfile?.name ?? "Alex Morgan";
  const driverMeta = previewProfile
    ? [previewProfile.email, previewProfile.phone].filter(Boolean).join(" · ")
    : "Sample customer profile";

  const hasPreviewSession = Boolean(previewProfile);
  const linkedVehicle = previewProfile?.vehicle ?? null;

  const vehicleCard = hasPreviewSession
    ? linkedVehicle
      ? {
          label: linkedVehicle.label,
          token: previewProfile?.vehicleToken ?? linkedVehicle.token,
          note: linkedVehicle.workshopNote,
          details: [
            { label: "Plate number", value: linkedVehicle.plate },
            { label: "Vehicle type", value: linkedVehicle.vehicleType },
            { label: "Fuel type", value: linkedVehicle.fuelType },
            { label: "Preferred service", value: linkedVehicle.preferredService },
          ],
        }
      : null
    : {
        label: DEFAULT_VEHICLE.label,
        token: null,
        note: null,
        details: DEFAULT_VEHICLE.details,
      };

  return (
    <div>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-[#2B1B24] sm:text-[24px]">
            My profile
          </h2>
          <p className="mt-1 text-[12px] text-[#6F5A66] sm:text-[13px]">
            {hasPreviewSession
              ? "Your preview account and linked vehicle details."
              : "Your sample driver and vehicle details at a glance."}
          </p>
        </div>
        {onLogout ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#EEDFD7] bg-[#FFFDFB] px-3 text-[12px] font-semibold text-[#6B4257] transition-colors hover:bg-[#F5EDE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDFB]"
          >
            <i className="bi bi-box-arrow-right leading-none" aria-hidden="true" />
            Logout / Switch account
          </button>
        ) : null}
      </header>

      <section
        aria-label="Customer profile"
        className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]"
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#F8DEA4] text-[#3A2431]"
          >
            <i className="bi bi-person-fill text-[24px] leading-none" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-bold text-[#2B1B24]">{driverName}</h3>
            <p className="mt-0.5 break-all text-[11px] text-[#6F5A66]">{driverMeta}</p>
          </div>
        </div>
        {previewProfile ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#F5D3DF] px-2.5 py-1 text-[10px] font-semibold text-[#5E3A4D]">
            {previewProfile.isDemo ? "Demo preview" : "Account preview"}
          </span>
        ) : null}
      </section>

      <section aria-labelledby="my-vehicle-title" className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="my-vehicle-title" className="text-[15px] font-bold text-[#2B1B24]">
            My vehicle
          </h3>
          {vehicleCard?.token ? (
            <span className="inline-flex items-center rounded-full border border-[#E7D8D0] bg-[#FFF9F5] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#6B4257]">
              Token: {vehicleCard.token}
            </span>
          ) : null}
        </div>

        {vehicleCard ? (
          <div className="mt-3 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="text-[16px] leading-none">
                🚗
              </span>
              <p className="text-[14px] font-bold text-[#2B1B24]">{vehicleCard.label}</p>
            </div>

            {vehicleCard.note ? (
              <p className="mt-1 text-[11px] text-[#6F5A66]">{vehicleCard.note}</p>
            ) : null}

            <dl className="mt-3 divide-y divide-[#F1E3DB] border-t border-[#F1E3DB]">
              {vehicleCard.details.map((detail) => (
                <div
                  key={detail.label}
                  className="flex items-center justify-between gap-4 py-3 text-[12px]"
                >
                  <dt className="text-[#6F5A66]">{detail.label}</dt>
                  <dd className="text-right font-semibold text-[#2B1B24]">{detail.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]">
            <p className="text-[13px] font-bold text-[#2B1B24]">No vehicle linked in this preview</p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#6F5A66]">
              Your preview account was created without a vehicle token, so no vehicle details are
              attached.
            </p>
            <a
              href="/trial?tab=account"
              className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#7C5067] underline underline-offset-4 hover:text-[#5E3A4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C5067]"
            >
              <span>Attach a vehicle token in Account options</span>
              <i className="bi bi-arrow-right text-xs leading-none" aria-hidden="true" />
            </a>
          </div>
        )}
      </section>

      <section
        aria-labelledby="profile-tip-title"
        className="mt-6 rounded-xl border border-[#F1E3DB] bg-[#FFFDFB] p-5 shadow-[0_10px_24px_-22px_rgba(74,38,55,0.5)]"
      >
        <h3 id="profile-tip-title" className="text-[13px] font-bold text-[#2B1B24]">
          Good care, less guesswork
        </h3>
        <p className="mt-1.5 text-[11px] leading-relaxed text-[#6F5A66]">
          Compare nearby workshops, choose a service, and send a booking request. The workshop will
          confirm your appointment.
        </p>
      </section>
    </div>
  );
}
