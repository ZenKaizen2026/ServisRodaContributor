export type AdminSectionId =
  | "dashboard"
  | "requests"
  | "customers"
  | "vehicles"
  | "workshops"
  | "services"
  | "schedule"
  | "reports"
  | "staff"
  | "settings";

export type AdminLanguage = "en" | "id";
export type AdminCurrency = "USD" | "IDR";
export type ReportPeriod = "7 days" | "30 days" | "90 days";

export type RequestStatus =
  | "New"
  | "Pending Review"
  | "Confirmed"
  | "In Progress"
  | "Waiting for Parts"
  | "Completed"
  | "Cancelled"
  | "Rejected";

export type RequestPriority = "High" | "Normal" | "Low";

export interface AdminServiceRequest {
  id: string;
  customer: string;
  vehicle: string;
  service: string;
  workshop: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  priority: RequestPriority;
  status: RequestStatus;
  mechanic?: string;
  estimateUsd: number;
  notes: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  vehicles: number;
  requests: number;
  lifetimeValue: number;
}

export interface AdminVehicle {
  id: string;
  model: string;
  owner: string;
  plate: string;
  mileage: string;
  fuel: "Petrol" | "Hybrid" | "Diesel";
  serviceRecords: number;
}

export interface AdminWorkshop {
  id: string;
  name: string;
  district: string;
  rating: number;
  workloadCurrent: number;
  workloadMax: number;
  hours: string;
  active: boolean;
  totalRequests: number;
  completedRequests: number;
}

export interface AdminServiceItem {
  id: string;
  name: string;
  description: string;
  category: "Maintenance" | "Tires" | "Inspection" | "Electrical";
  startingAt: number;
  durationMin: number;
  active: boolean;
  icon: "gear" | "tire" | "bolt";
}

export interface AdminStaffMember {
  id: string;
  name: string;
  email: string;
  role: "Super Admin" | "Operations Admin" | "Workshop Manager" | "Support Agent";
  lastActivity: string;
  active: boolean;
}

export interface AdminActivityItem {
  id: string;
  title: string;
  timestamp: string;
}

export interface ReportPeriodData {
  requestsCreated: number;
  volume: { label: string; value: number }[];
  statusCounts: Record<RequestStatus, number>;
  revenueByService: { service: string; amountUsd: number }[];
  workshopPerformance: {
    id: string;
    name: string;
    rating: number;
    requests: number;
    completed: number;
  }[];
  newCustomers: number;
  totalCustomers: number;
}

export const USD_TO_IDR_RATE = 16000;

export function formatAdminCurrency(usdAmount: number, currency: AdminCurrency): string {
  if (currency === "IDR") {
    const idrValue = Math.round(usdAmount * USD_TO_IDR_RATE);
    return `Rp ${idrValue.toLocaleString("id-ID")}`;
  }
  return `$${Math.round(usdAmount).toLocaleString("en-US")}`;
}

export function currencyInputToUsd(inputAmount: number, currency: AdminCurrency): number {
  if (currency === "IDR") {
    return inputAmount / USD_TO_IDR_RATE;
  }
  return inputAmount;
}

export const ADMIN_COPY: Record<
  AdminLanguage,
  {
    eyebrow: string;
    sidebarFooterTitle: string;
    sidebarFooterSub: string;
    nav: Record<AdminSectionId, { label: string; title: string; subtitle: string }>;
    dashboard: {
      totalRequests: string;
      totalRequestsSub: string;
      pendingReview: string;
      pendingReviewSub: string;
      activeServices: string;
      activeServicesSub: string;
      completed: string;
      completedSub: string;
      revenue: string;
      revenueSub: string;
      customersWorkshops: string;
      customersWorkshopsSub: string;
      recentRequests: string;
      viewAll: string;
      quickActions: string;
      reviewRequests: string;
      openSchedule: string;
      addService: string;
      statusBreakdown: string;
      notifications: string;
      alertsToReview: string;
      alertDetail: string;
      recentActivity: string;
    };
    requests: {
      heading: string;
      matching: string;
      searchLabel: string;
      searchPlaceholder: string;
      status: string;
      allStatuses: string;
      service: string;
      allServices: string;
      workshop: string;
      allWorkshops: string;
      date: string;
      priority: string;
      allPriorities: string;
      empty: string;
      showing: string;
    };
    reports: {
      heading: string;
      subtitle: string;
      copySummary: string;
      copied: string;
      serviceVolume: string;
      requestsCreated: string;
      statusDistribution: string;
      revenueByService: string;
      completedTotal: string;
      workshopPerformance: string;
      completedWord: string;
      requestsWord: string;
      customerGrowth: string;
      newCustomersText: string;
      periods: Record<ReportPeriod, string>;
    };
    staff: {
      heading: string;
      activeMembers: string;
      inviteStaff: string;
      rolePermissions: string;
      activate: string;
      deactivate: string;
      modalTitle: string;
      modalEyebrow: string;
      fullName: string;
      email: string;
      role: string;
      cancel: string;
      sendInvite: string;
    };
    settings: {
      heading: string;
      subtitle: string;
      profile: string;
      displayName: string;
      emailAddress: string;
      saveProfile: string;
      saved: string;
      notifications: string;
      newRequests: string;
      overdueServices: string;
      scheduleConflicts: string;
      notifHint: string;
      systemSettings: string;
      displayLanguage: string;
      displayTimezone: string;
      displayCurrency: string;
      systemHint: string;
      prototypeTitle: string;
      prototypeDesc: string;
    };
  }
> = {
  en: {
    eyebrow: "OPERATIONS CONSOLE · SAMPLE DATA",
    sidebarFooterTitle: "ServisRoda operations",
    sidebarFooterSub: "Sample admin workspace",
    nav: {
      dashboard: {
        label: "Dashboard",
        title: "Dashboard overview",
        subtitle: "A clear view of every service in motion.",
      },
      requests: {
        label: "Service Requests",
        title: "Service requests",
        subtitle: "Review, assign, and move customer requests forward.",
      },
      customers: {
        label: "Customers",
        title: "Customers",
        subtitle: "People, vehicles, and service relationships.",
      },
      vehicles: {
        label: "Vehicles",
        title: "Vehicles",
        subtitle: "A connected record of cars under your care.",
      },
      workshops: {
        label: "Workshops",
        title: "Workshops",
        subtitle: "Capacity and performance across your network.",
      },
      services: {
        label: "Services",
        title: "Service catalogue",
        subtitle: "Keep your offerings accurate and up to date.",
      },
      schedule: {
        label: "Schedule",
        title: "Schedule & availability",
        subtitle: "Appointments and workshop workload at a glance.",
      },
      reports: {
        label: "Reports",
        title: "Reports",
        subtitle: "Understand service volume and operational performance.",
      },
      staff: {
        label: "Staff",
        title: "Staff & admins",
        subtitle: "Manage the people behind the service.",
      },
      settings: {
        label: "Settings",
        title: "Settings",
        subtitle: "Your workspace and notification preferences.",
      },
    },
    dashboard: {
      totalRequests: "Total requests",
      totalRequestsSub: "All service records",
      pendingReview: "Pending review",
      pendingReviewSub: "Needs attention",
      activeServices: "Active services",
      activeServicesSub: "Currently in workflow",
      completed: "Completed",
      completedSub: "Finished services",
      revenue: "Revenue",
      revenueSub: "Completed services",
      customersWorkshops: "Customers / workshops",
      customersWorkshopsSub: "Connected network",
      recentRequests: "Recent requests",
      viewAll: "View all →",
      quickActions: "Quick actions",
      reviewRequests: "Review requests",
      openSchedule: "Open schedule",
      addService: "Add service",
      statusBreakdown: "Status breakdown",
      notifications: "Notifications",
      alertsToReview: "alerts to review",
      alertDetail: "New request SR-1048 needs review",
      recentActivity: "Recent activity",
    },
    requests: {
      heading: "All service requests",
      matching: "matching requests · select a row to manage it",
      searchLabel: "Search",
      searchPlaceholder: "Search ID, customer, vehicle...",
      status: "Status",
      allStatuses: "All statuses",
      service: "Service",
      allServices: "All services",
      workshop: "Workshop",
      allWorkshops: "All workshops",
      date: "Date",
      priority: "Priority",
      allPriorities: "All priorities",
      empty: "No requests match your current filter.",
      showing: "sample requests · select a request ID for details",
    },
    reports: {
      heading: "Operational reports",
      subtitle: "Sample-data insights for the selected period.",
      copySummary: "Copy summary",
      copied: "Summary copied",
      serviceVolume: "Service volume",
      requestsCreated: "requests created",
      statusDistribution: "Status distribution",
      revenueByService: "Revenue by service",
      completedTotal: "Completed services · total",
      workshopPerformance: "Workshop performance",
      completedWord: "completed",
      requestsWord: "requests",
      customerGrowth: "Customer growth",
      newCustomersText: "new sample customers in this period",
      periods: {
        "7 days": "7 days",
        "30 days": "30 days",
        "90 days": "90 days",
      },
    },
    staff: {
      heading: "Staff & admins",
      activeMembers: "active team members",
      inviteStaff: "Invite staff",
      rolePermissions: "Role permissions",
      activate: "Activate",
      deactivate: "Deactivate",
      modalTitle: "Invite new team member",
      modalEyebrow: "Team Management",
      fullName: "Full name",
      email: "Email address",
      role: "Role",
      cancel: "Cancel",
      sendInvite: "Send invite",
    },
    settings: {
      heading: "Workspace settings",
      subtitle: "Adjust your admin profile and preferences.",
      profile: "Profile",
      displayName: "Display name",
      emailAddress: "Email address",
      saveProfile: "Save profile",
      saved: "Saved!",
      notifications: "Notifications",
      newRequests: "New requests",
      overdueServices: "Overdue services",
      scheduleConflicts: "Schedule conflicts",
      notifHint: "Preferences control which alerts appear in this prototype.",
      systemSettings: "System settings",
      displayLanguage: "Display language",
      displayTimezone: "Display timezone",
      displayCurrency: "Display currency",
      systemHint: "Changes apply immediately across the workspace.",
      prototypeTitle: "Standalone admin prototype",
      prototypeDesc: "Records and changes shown here are sample workspace data for this session.",
    },
  },
  id: {
    eyebrow: "KONSOL OPERASIONAL · DATA SAMPEL",
    sidebarFooterTitle: "Operasional ServisRoda",
    sidebarFooterSub: "Workspace admin sampel",
    nav: {
      dashboard: {
        label: "Dasbor",
        title: "Ringkasan dasbor",
        subtitle: "Pantauan menyeluruh seluruh layanan yang sedang berjalan.",
      },
      requests: {
        label: "Permintaan Servis",
        title: "Permintaan servis",
        subtitle: "Tinjau, tugaskan, dan proses permintaan pelanggan.",
      },
      customers: {
        label: "Pelanggan",
        title: "Pelanggan",
        subtitle: "Profil pelanggan, kendaraan, dan riwayat layanan.",
      },
      vehicles: {
        label: "Kendaraan",
        title: "Kendaraan",
        subtitle: "Catatan kendaraan terhubung yang sedang ditangani.",
      },
      workshops: {
        label: "Bengkel",
        title: "Bengkel",
        subtitle: "Kapasitas dan performa jaringan bengkel.",
      },
      services: {
        label: "Layanan",
        title: "Katalog layanan",
        subtitle: "Kelola daftar layanan dan tarif secara akurat.",
      },
      schedule: {
        label: "Jadwal",
        title: "Jadwal & ketersediaan",
        subtitle: "Agenda kunjungan dan beban kerja bengkel harian.",
      },
      reports: {
        label: "Laporan",
        title: "Laporan",
        subtitle: "Analisis volume servis dan performa operasional.",
      },
      staff: {
        label: "Staf",
        title: "Staf & admin",
        subtitle: "Kelola tim operasional dan hak akses.",
      },
      settings: {
        label: "Pengaturan",
        title: "Pengaturan",
        subtitle: "Preferensi bahasa, mata uang, dan notifikasi workspace.",
      },
    },
    dashboard: {
      totalRequests: "Total permintaan",
      totalRequestsSub: "Semua catatan servis",
      pendingReview: "Menunggu tinjauan",
      pendingReviewSub: "Perlu perhatian",
      activeServices: "Servis aktif",
      activeServicesSub: "Sedang dikerjakan",
      completed: "Selesai",
      completedSub: "Layanan tuntas",
      revenue: "Pendapatan",
      revenueSub: "Layanan selesai",
      customersWorkshops: "Pelanggan / bengkel",
      customersWorkshopsSub: "Jaringan terhubung",
      recentRequests: "Permintaan terbaru",
      viewAll: "Lihat semua →",
      quickActions: "Aksi cepat",
      reviewRequests: "Tinjau permintaan",
      openSchedule: "Buka jadwal",
      addService: "Tambah layanan",
      statusBreakdown: "Sebaran status",
      notifications: "Notifikasi",
      alertsToReview: "peringatan perlu ditinjau",
      alertDetail: "Permintaan baru SR-1048 perlu ditinjau",
      recentActivity: "Aktivitas terbaru",
    },
    requests: {
      heading: "Semua permintaan servis",
      matching: "permintaan cocok · pilih baris untuk mengelola",
      searchLabel: "Pencarian",
      searchPlaceholder: "Cari ID, pelanggan, kendaraan...",
      status: "Status",
      allStatuses: "Semua status",
      service: "Layanan",
      allServices: "Semua layanan",
      workshop: "Bengkel",
      allWorkshops: "Semua bengkel",
      date: "Tanggal",
      priority: "Prioritas",
      allPriorities: "Semua prioritas",
      empty: "Tidak ada permintaan yang sesuai dengan filter.",
      showing: "permintaan sampel · klik ID untuk detail",
    },
    reports: {
      heading: "Laporan operasional",
      subtitle: "Ringkasan data sampel untuk periode terpilih.",
      copySummary: "Salin ringkasan",
      copied: "Ringkasan disalin",
      serviceVolume: "Volume layanan",
      requestsCreated: "permintaan dibuat",
      statusDistribution: "Distribusi status",
      revenueByService: "Pendapatan per layanan",
      completedTotal: "Layanan selesai · total",
      workshopPerformance: "Performa bengkel",
      completedWord: "selesai",
      requestsWord: "permintaan",
      customerGrowth: "Pertumbuhan pelanggan",
      newCustomersText: "pelanggan baru pada periode ini",
      periods: {
        "7 days": "7 hari",
        "30 days": "30 hari",
        "90 days": "90 hari",
      },
    },
    staff: {
      heading: "Staf & admin",
      activeMembers: "anggota tim aktif",
      inviteStaff: "Undang staf",
      rolePermissions: "Hak akses peran",
      activate: "Aktifkan",
      deactivate: "Nonaktifkan",
      modalTitle: "Undang anggota tim baru",
      modalEyebrow: "Manajemen Tim",
      fullName: "Nama lengkap",
      email: "Alamat email",
      role: "Peran",
      cancel: "Batal",
      sendInvite: "Kirim undangan",
    },
    settings: {
      heading: "Pengaturan workspace",
      subtitle: "Sesuaikan profil admin, bahasa, dan mata uang.",
      profile: "Profil",
      displayName: "Nama tampilan",
      emailAddress: "Alamat email",
      saveProfile: "Simpan profil",
      saved: "Tersimpan!",
      notifications: "Notifikasi",
      newRequests: "Permintaan baru",
      overdueServices: "Servis terlambat",
      scheduleConflicts: "Konflik jadwal",
      notifHint: "Preferensi menentukan peringatan yang tampil di prototipe ini.",
      systemSettings: "Pengaturan sistem",
      displayLanguage: "Bahasa tampilan",
      displayTimezone: "Zona waktu",
      displayCurrency: "Mata uang / tarif",
      systemHint: "Perubahan langsung diterapkan ke seluruh halaman admin.",
      prototypeTitle: "Prototipe admin mandiri",
      prototypeDesc: "Data dan perubahan di sini adalah data sampel untuk sesi ini.",
    },
  },
};

export const ALL_REQUEST_STATUSES: RequestStatus[] = [
  "New",
  "Pending Review",
  "Confirmed",
  "In Progress",
  "Waiting for Parts",
  "Completed",
  "Cancelled",
  "Rejected",
];

export const INITIAL_REQUESTS: AdminServiceRequest[] = [
  {
    id: "SR-1048",
    customer: "Alex Morgan",
    vehicle: "2019 Honda Civic",
    service: "Routine Service",
    workshop: "Riverside Auto Care",
    date: "2026-11-30",
    time: "09:00",
    priority: "High",
    status: "New",
    estimateUsd: 89,
    notes: "Annual preventive maintenance and fluid top-up.",
  },
  {
    id: "SR-1047",
    customer: "Taylor Reed",
    vehicle: "2021 Toyota Corolla",
    service: "Oil Change",
    workshop: "Westside Motor Works",
    date: "2026-12-01",
    time: "10:00",
    priority: "Normal",
    status: "Pending Review",
    estimateUsd: 49,
    notes: "Synthetic oil + filter replacement requested.",
  },
  {
    id: "SR-1046",
    customer: "Jordan Kim",
    vehicle: "2018 Mazda CX-5",
    service: "Tire Repair",
    workshop: "North Point Garage",
    date: "2026-11-29",
    time: "13:00",
    priority: "High",
    status: "Confirmed",
    mechanic: "Kai Tan",
    estimateUsd: 35,
    notes: "Rear-right puncture inspection and patch.",
  },
  {
    id: "SR-1045",
    customer: "Sam Rivera",
    vehicle: "2020 Ford Focus",
    service: "Brake Inspection",
    workshop: "Riverside Auto Care",
    date: "2026-11-29",
    time: "11:00",
    priority: "Normal",
    status: "In Progress",
    mechanic: "Omar Patel",
    estimateUsd: 59,
    notes: "Squeaking noise on front brake pads.",
  },
  {
    id: "SR-1044",
    customer: "Casey Nguyen",
    vehicle: "2022 Hyundai i30",
    service: "Battery Check",
    workshop: "Westside Motor Works",
    date: "2026-11-28",
    time: "14:00",
    priority: "Normal",
    status: "Waiting for Parts",
    estimateUsd: 29,
    notes: "Replacement 12V terminal clamp ordered.",
  },
  {
    id: "SR-1043",
    customer: "Morgan Ellis",
    vehicle: "2020 Kia Sportage",
    service: "Routine Service",
    workshop: "North Point Garage",
    date: "2026-11-25",
    time: "09:00",
    priority: "Low",
    status: "Completed",
    estimateUsd: 129,
    notes: "Full 50k inspection completed without issues.",
  },
  {
    id: "SR-1042",
    customer: "Alex Morgan",
    vehicle: "2019 Honda Civic",
    service: "Oil Change",
    workshop: "Westside Motor Works",
    date: "2026-11-17",
    time: "10:00",
    priority: "Normal",
    status: "Completed",
    estimateUsd: 59,
    notes: "Completed on schedule.",
  },
  {
    id: "SR-1041",
    customer: "Taylor Reed",
    vehicle: "2021 Toyota Corolla",
    service: "Brake Inspection",
    workshop: "Riverside Auto Care",
    date: "2026-11-21",
    time: "13:00",
    priority: "Low",
    status: "Cancelled",
    estimateUsd: 59,
    notes: "Cancelled by customer prior to drop-off.",
  },
  {
    id: "SR-1040",
    customer: "Jordan Kim",
    vehicle: "2018 Mazda CX-5",
    service: "Battery Check",
    workshop: "North Point Garage",
    date: "2026-11-20",
    time: "14:00",
    priority: "Normal",
    status: "Rejected",
    estimateUsd: 29,
    notes: "Requested slot unavailable at workshop.",
  },
  {
    id: "SR-1039",
    customer: "Casey Nguyen",
    vehicle: "2022 Hyundai i30",
    service: "Tire Repair",
    workshop: "Westside Motor Works",
    date: "2026-11-09",
    time: "11:00",
    priority: "Normal",
    status: "Completed",
    estimateUsd: 42,
    notes: "Tire patched and balanced.",
  },
];

export const INITIAL_CUSTOMERS: AdminCustomer[] = [
  { id: "c1", name: "Alex Morgan", email: "alex.morgan@example.com", vehicles: 1, requests: 2, lifetimeValue: 59 },
  { id: "c2", name: "Taylor Reed", email: "taylor.reed@example.com", vehicles: 1, requests: 2, lifetimeValue: 0 },
  { id: "c3", name: "Jordan Kim", email: "jordan.kim@example.com", vehicles: 1, requests: 2, lifetimeValue: 0 },
  { id: "c4", name: "Sam Rivera", email: "sam.rivera@example.com", vehicles: 1, requests: 1, lifetimeValue: 0 },
  { id: "c5", name: "Casey Nguyen", email: "casey.nguyen@example.com", vehicles: 1, requests: 2, lifetimeValue: 42 },
  { id: "c6", name: "Morgan Ellis", email: "morgan.ellis@example.com", vehicles: 1, requests: 1, lifetimeValue: 129 },
];

export const INITIAL_VEHICLES: AdminVehicle[] = [
  { id: "v1", model: "2019 Honda Civic", owner: "Alex Morgan", plate: "SR-4821", mileage: "48.200 mi", fuel: "Petrol", serviceRecords: 2 },
  { id: "v2", model: "2021 Toyota Corolla", owner: "Taylor Reed", plate: "SR-3197", mileage: "31.500 mi", fuel: "Hybrid", serviceRecords: 2 },
  { id: "v3", model: "2018 Mazda CX-5", owner: "Jordan Kim", plate: "SR-7064", mileage: "76.100 mi", fuel: "Petrol", serviceRecords: 2 },
  { id: "v4", model: "2020 Ford Focus", owner: "Sam Rivera", plate: "SR-5820", mileage: "39.800 mi", fuel: "Diesel", serviceRecords: 1 },
  { id: "v5", model: "2022 Hyundai i30", owner: "Casey Nguyen", plate: "SR-2645", mileage: "22.500 mi", fuel: "Petrol", serviceRecords: 2 },
  { id: "v6", model: "2020 Kia Sportage", owner: "Morgan Ellis", plate: "SR-8914", mileage: "54.800 mi", fuel: "Hybrid", serviceRecords: 1 },
];

export const INITIAL_WORKSHOPS: AdminWorkshop[] = [
  {
    id: "w1",
    name: "Riverside Auto Care",
    district: "River District",
    rating: 4.9,
    workloadCurrent: 1,
    workloadMax: 5,
    hours: "Mon–Sat · 8:00 AM–6:00 PM",
    active: true,
    totalRequests: 3,
    completedRequests: 0,
  },
  {
    id: "w2",
    name: "Westside Motor Works",
    district: "West End",
    rating: 4.8,
    workloadCurrent: 0,
    workloadMax: 4,
    hours: "Mon–Fri · 8:30 AM–5:30 PM",
    active: true,
    totalRequests: 4,
    completedRequests: 2,
  },
  {
    id: "w3",
    name: "North Point Garage",
    district: "North Point",
    rating: 4.7,
    workloadCurrent: 1,
    workloadMax: 3,
    hours: "Mon–Sat · 9:00 AM–6:00 PM",
    active: true,
    totalRequests: 3,
    completedRequests: 1,
  },
  {
    id: "w4",
    name: "Harbor Street Motors",
    district: "Harbor Quarter",
    rating: 4.6,
    workloadCurrent: 0,
    workloadMax: 3,
    hours: "Mon–Fri · 9:00 AM–5:00 PM",
    active: false,
    totalRequests: 0,
    completedRequests: 0,
  },
];

export const INITIAL_SERVICES: AdminServiceItem[] = [
  {
    id: "s1",
    name: "Routine Service",
    description: "Comprehensive inspection and preventive maintenance.",
    category: "Maintenance",
    startingAt: 89,
    durationMin: 120,
    active: true,
    icon: "gear",
  },
  {
    id: "s2",
    name: "Oil Change",
    description: "Engine oil and filter replacement.",
    category: "Maintenance",
    startingAt: 49,
    durationMin: 45,
    active: true,
    icon: "gear",
  },
  {
    id: "s3",
    name: "Tire Repair",
    description: "Puncture assessment and safe tire repair.",
    category: "Tires",
    startingAt: 35,
    durationMin: 60,
    active: true,
    icon: "tire",
  },
  {
    id: "s4",
    name: "Brake Inspection",
    description: "Brake pad, rotor and fluid safety check.",
    category: "Inspection",
    startingAt: 59,
    durationMin: 75,
    active: true,
    icon: "gear",
  },
  {
    id: "s5",
    name: "Battery Check",
    description: "Battery health and charging system test.",
    category: "Electrical",
    startingAt: 29,
    durationMin: 30,
    active: true,
    icon: "bolt",
  },
];

export const INITIAL_STAFF: AdminStaffMember[] = [
  { id: "st1", name: "Avery Brooks", email: "avery@servisroda.example", role: "Super Admin", lastActivity: "Today, 09:42", active: true },
  { id: "st2", name: "Nina Patel", email: "nina@servisroda.example", role: "Operations Admin", lastActivity: "Today, 08:15", active: true },
  { id: "st3", name: "Chris Walker", email: "chris@servisroda.example", role: "Workshop Manager", lastActivity: "Yesterday, 16:30", active: true },
  { id: "st4", name: "Riley Chen", email: "riley@servisroda.example", role: "Support Agent", lastActivity: "3 days ago", active: false },
];

export const ROLE_PERMISSIONS = [
  {
    role: "Super Admin",
    description: "Full access to operations, staff, reports and settings.",
  },
  {
    role: "Operations Admin",
    description: "Manage requests, customers, scheduling and reports.",
  },
  {
    role: "Workshop Manager",
    description: "Manage workshop assignments and service progress.",
  },
  {
    role: "Support Agent",
    description: "View requests and customers; add support notes.",
  },
];

export const INITIAL_ACTIVITIES: AdminActivityItem[] = [
  { id: "a1", title: "New request SR-1048 received", timestamp: "Today · 09:42" },
  { id: "a2", title: "SR-1045 moved to In Progress", timestamp: "Today · 08:15" },
  { id: "a3", title: "SR-1044 marked Waiting for Parts", timestamp: "Yesterday · 14:20" },
];

export const REPORT_DATA_BY_PERIOD: Record<ReportPeriod, ReportPeriodData> = {
  "7 days": {
    requestsCreated: 6,
    volume: [
      { label: "P1", value: 0 },
      { label: "P2", value: 1 },
      { label: "P3", value: 1 },
      { label: "P4", value: 2 },
      { label: "P5", value: 2 },
    ],
    statusCounts: {
      New: 1,
      "Pending Review": 1,
      Confirmed: 1,
      "In Progress": 1,
      "Waiting for Parts": 1,
      Completed: 1,
      Cancelled: 0,
      Rejected: 0,
    },
    revenueByService: [
      { service: "Routine Service", amountUsd: 129 },
      { service: "Oil Change", amountUsd: 0 },
      { service: "Tire Repair", amountUsd: 0 },
      { service: "Brake Inspection", amountUsd: 0 },
      { service: "Battery Check", amountUsd: 0 },
    ],
    workshopPerformance: [
      { id: "w1", name: "Riverside Auto Care", rating: 4.9, requests: 2, completed: 0 },
      { id: "w2", name: "Westside Motor Works", rating: 4.8, requests: 2, completed: 0 },
      { id: "w3", name: "North Point Garage", rating: 4.7, requests: 2, completed: 1 },
      { id: "w4", name: "Harbor Street Motors", rating: 4.6, requests: 0, completed: 0 },
    ],
    newCustomers: 1,
    totalCustomers: 6,
  },
  "30 days": {
    requestsCreated: 10,
    volume: [
      { label: "P1", value: 0 },
      { label: "P2", value: 1 },
      { label: "P3", value: 2 },
      { label: "P4", value: 2 },
      { label: "P5", value: 5 },
    ],
    statusCounts: {
      New: 1,
      "Pending Review": 1,
      Confirmed: 1,
      "In Progress": 1,
      "Waiting for Parts": 1,
      Completed: 3,
      Cancelled: 1,
      Rejected: 1,
    },
    revenueByService: [
      { service: "Routine Service", amountUsd: 129 },
      { service: "Oil Change", amountUsd: 59 },
      { service: "Tire Repair", amountUsd: 42 },
      { service: "Brake Inspection", amountUsd: 0 },
      { service: "Battery Check", amountUsd: 0 },
    ],
    workshopPerformance: [
      { id: "w1", name: "Riverside Auto Care", rating: 4.9, requests: 3, completed: 0 },
      { id: "w2", name: "Westside Motor Works", rating: 4.8, requests: 4, completed: 2 },
      { id: "w3", name: "North Point Garage", rating: 4.7, requests: 3, completed: 1 },
      { id: "w4", name: "Harbor Street Motors", rating: 4.6, requests: 0, completed: 0 },
    ],
    newCustomers: 2,
    totalCustomers: 6,
  },
  "90 days": {
    requestsCreated: 24,
    volume: [
      { label: "P1", value: 3 },
      { label: "P2", value: 4 },
      { label: "P3", value: 5 },
      { label: "P4", value: 5 },
      { label: "P5", value: 7 },
    ],
    statusCounts: {
      New: 1,
      "Pending Review": 1,
      Confirmed: 2,
      "In Progress": 1,
      "Waiting for Parts": 1,
      Completed: 14,
      Cancelled: 2,
      Rejected: 2,
    },
    revenueByService: [
      { service: "Routine Service", amountUsd: 445 },
      { service: "Oil Change", amountUsd: 245 },
      { service: "Tire Repair", amountUsd: 168 },
      { service: "Brake Inspection", amountUsd: 118 },
      { service: "Battery Check", amountUsd: 58 },
    ],
    workshopPerformance: [
      { id: "w1", name: "Riverside Auto Care", rating: 4.9, requests: 8, completed: 5 },
      { id: "w2", name: "Westside Motor Works", rating: 4.8, requests: 9, completed: 6 },
      { id: "w3", name: "North Point Garage", rating: 4.7, requests: 6, completed: 3 },
      { id: "w4", name: "Harbor Street Motors", rating: 4.6, requests: 1, completed: 0 },
    ],
    newCustomers: 5,
    totalCustomers: 6,
  },
};
