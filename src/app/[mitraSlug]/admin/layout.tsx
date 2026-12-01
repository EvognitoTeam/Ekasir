"use client";

import type {
  ReactNode,
} from "react";

import {
  useEffect,
  useRef,
  useState,
} from "react";

import Image from "next/image";

import {
  useParams,
  usePathname,
  useRouter,
} from "next/navigation";

import {
  AnimatePresence,
  motion,
} from "framer-motion";

import type {
  LucideIcon,
} from "lucide-react";

import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Coffee,
  ExternalLink,
  Gift,
  Languages,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  Sofa,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";

import {
  useLanguageStore,
} from "@/store/language.store";

import {
  KALOO_BRAND,
} from "@/config/brand";

type Locale =
  | "id"
  | "en";

type AdminRoute =
  | "dashboard"
  | "sales"
  | "ledger"
  | "menu"
  | "addon"
  | "table"
  | "promos"
  | "branch"
  | "staff"
  | "loyalty"
  | "settings";

type ParentMenuId =
  | "sales"
  | "operations"
  | "management";

type AdminUser = {
  id?: number | string;
  name: string;
  email: string;
  role: string;
};

type ChildMenu = {
  id: Exclude<
    AdminRoute,
    "dashboard"
  >;
  icon: LucideIcon;
};

type ParentMenu = {
  id: ParentMenuId;
  icon: LucideIcon;
  children: ChildMenu[];
};

const PARENT_MENUS:
  ParentMenu[] = [
    {
      id:
        "sales",
      icon:
        BarChart3,
      children: [
        {
          id:
            "sales",
          icon:
            BarChart3,
        },
        {
          id:
            "ledger",
          icon:
            BookOpen,
        },
      ],
    },

    {
      id:
        "operations",
      icon:
        Store,
      children: [
        {
          id:
            "menu",
          icon:
            Coffee,
        },
        {
          id:
            "addon",
          icon:
            Package,
        },
        {
          id:
            "table",
          icon:
            Sofa,
        },
        {
          id:
            "promos",
          icon:
            Tag,
        },
      ],
    },

    {
      id:
        "management",
      icon:
        Settings,
      children: [
        {
          id:
            "branch",
          icon:
            Store,
        },
        {
          id:
            "staff",
          icon:
            Users,
        },
        {
          id:
            "loyalty",
          icon:
            Gift,
        },
        {
          id:
            "settings",
          icon:
            Settings,
        },
      ],
    },
  ];

const copy = {
  id: {
    workspace:
      "Admin Workspace",

    dashboard:
      "Dashboard",

    parent: {
      sales: {
        label:
          "Penjualan",
        description:
          "Analitik dan transaksi",
      },

      operations: {
        label:
          "Operasional",
        description:
          "Menu, meja dan promo",
      },

      management: {
        label:
          "Manajemen",
        description:
          "Outlet, tim dan sistem",
      },
    },

    nav: {
      dashboard: [
        "Dashboard",
        "Ringkasan operasional",
      ],

      sales: [
        "Riwayat Penjualan",
        "Analitik dan performa",
      ],

      ledger: [
        "Transaksi",
        "Riwayat dan detail order",
      ],

      menu: [
        "Katalog Menu",
        "Produk dan kategori",
      ],

      addon: [
        "Addon Menu",
        "Opsi dan tambahan menu",
      ],

      table: [
        "Daftar Meja",
        "Meja, QR dan reservasi",
      ],

      promos: [
        "Promo & Event",
        "Diskon dan kampanye",
      ],

      branch: [
        "Cabang Outlet",
        "Lokasi dan cabang",
      ],

      staff: [
        "Staf & QR Login",
        "Akses akun staf",
      ],

      loyalty: [
        "Loyalty & Points",
        "Program pelanggan",
      ],

      settings: [
        "Konfigurasi",
        "Pajak dan sistem",
      ],
    },

    page: {
      dashboard:
        "Dashboard",

      sales:
        "Riwayat Penjualan",

      ledger:
        "Transaksi",

      menu:
        "Katalog Menu",

      addon:
        "Addon Menu",

      table:
        "Daftar Meja",

      promos:
        "Promo & Event",

      branch:
        "Cabang Outlet",

      staff:
        "Staf & QR Login",

      loyalty:
        "Loyalty & Points",

      settings:
        "Konfigurasi Sistem",
    },

    owner:
      "Owner",

    customerMenu:
      "Buka menu customer",

    logout:
      "Keluar",

    language:
      "Bahasa",

    openMenu:
      "Buka navigasi",

    closeMenu:
      "Tutup navigasi",

    account:
      "Akun",

    secure:
      "Owner terverifikasi",

    checking:
      "Memeriksa session Admin",

    checkingDescription:
      "Menyiapkan workspace KALOO POS.",

    mobileNavigation:
      "Navigasi Admin",

    currentPage:
      "Halaman aktif",
  },

  en: {
    workspace:
      "Admin Workspace",

    dashboard:
      "Dashboard",

    parent: {
      sales: {
        label:
          "Sales",
        description:
          "Analytics and transactions",
      },

      operations: {
        label:
          "Operations",
        description:
          "Menu, tables and promos",
      },

      management: {
        label:
          "Management",
        description:
          "Outlets, team and system",
      },
    },

    nav: {
      dashboard: [
        "Dashboard",
        "Operational overview",
      ],

      sales: [
        "Sales History",
        "Analytics and performance",
      ],

      ledger: [
        "Transactions",
        "Order history and details",
      ],

      menu: [
        "Menu Catalog",
        "Products and categories",
      ],

      addon: [
        "Menu Add-ons",
        "Options and extras",
      ],

      table: [
        "Tables",
        "Tables, QR and reservations",
      ],

      promos: [
        "Promos & Events",
        "Discounts and campaigns",
      ],

      branch: [
        "Outlets",
        "Locations and branches",
      ],

      staff: [
        "Staff & QR Login",
        "Staff account access",
      ],

      loyalty: [
        "Loyalty & Points",
        "Customer program",
      ],

      settings: [
        "Configuration",
        "Tax and system",
      ],
    },

    page: {
      dashboard:
        "Dashboard",

      sales:
        "Sales History",

      ledger:
        "Transactions",

      menu:
        "Menu Catalog",

      addon:
        "Menu Add-ons",

      table:
        "Tables",

      promos:
        "Promos & Events",

      branch:
        "Outlets",

      staff:
        "Staff & QR Login",

      loyalty:
        "Loyalty & Points",

      settings:
        "System Configuration",
    },

    owner:
      "Owner",

    customerMenu:
      "Open customer menu",

    logout:
      "Sign out",

    language:
      "Language",

    openMenu:
      "Open navigation",

    closeMenu:
      "Close navigation",

    account:
      "Account",

    secure:
      "Verified Owner",

    checking:
      "Checking Admin session",

    checkingDescription:
      "Preparing your KALOO POS workspace.",

    mobileNavigation:
      "Admin Navigation",

    currentPage:
      "Current page",
  },
} as const;

function getActiveRoute(
  pathname: string,
): AdminRoute {
  const segments =
    pathname
      .split("/")
      .filter(Boolean);

  const adminIndex =
    segments.indexOf(
      "admin",
    );

  const candidate =
    adminIndex >= 0
      ? segments[
          adminIndex + 1
        ]
      : "dashboard";

  const allowed:
    AdminRoute[] = [
      "dashboard",
      "sales",
      "ledger",
      "menu",
      "addon",
      "table",
      "promos",
      "branch",
      "staff",
      "loyalty",
      "settings",
    ];

  return allowed.includes(
    candidate as AdminRoute,
  )
    ? candidate as AdminRoute
    : "dashboard";
}

function getParentForRoute(
  route: AdminRoute,
):
  | ParentMenuId
  | null {
  if (
    route === "sales" ||
    route === "ledger"
  ) {
    return "sales";
  }

  if (
    route === "menu" ||
    route === "addon" ||
    route === "table" ||
    route === "promos"
  ) {
    return "operations";
  }

  if (
    route === "branch" ||
    route === "staff" ||
    route === "loyalty" ||
    route === "settings"
  ) {
    return "management";
  }

  return null;
}

function getHomeForRole(
  slug: string,
  role: string,
) {
  const normalizedRole =
    role.toLowerCase();

  if (
    normalizedRole ===
    "owner"
  ) {
    return `/${slug}/admin/dashboard`;
  }

  if (
    normalizedRole ===
    "cashier"
  ) {
    return `/${slug}/cashier`;
  }

  if (
    normalizedRole ===
    "kitchen"
  ) {
    return `/${slug}/kitchen`;
  }

  return "/login?error=not_authorized";
}

function initials(
  name: string,
) {
  const value =
    name.trim();

  if (
    !value
  ) {
    return "O";
  }

  return value
    .split(/\s+/)
    .slice(
      0,
      2,
    )
    .map(
      (
        part,
      ) =>
        part[0],
    )
    .join("")
    .toUpperCase();
}

export default function AdminLayout({
  children,
}: {
  children:
    ReactNode;
}) {
  const params =
    useParams<{
      mitraSlug:
        string;
    }>();

  const pathname =
    usePathname();

  const router =
    useRouter();

  const slug =
    String(
      params.mitraSlug ??
        "",
    );

  const activeRoute =
    getActiveRoute(
      pathname,
    );

  const activeParent =
    getParentForRoute(
      activeRoute,
    );

  const locale =
    useLanguageStore(
      (
        state,
      ) =>
        state.locale,
    ) as Locale;

  const setLocale =
    useLanguageStore(
      (
        state,
      ) =>
        state.setLocale,
    );

  const t =
    copy[locale];

  const [
    isCheckingAuth,
    setIsCheckingAuth,
  ] =
    useState(
      true,
    );

  const [
    isAuthorized,
    setIsAuthorized,
  ] =
    useState(
      false,
    );

  const [
    adminUser,
    setAdminUser,
  ] =
    useState<AdminUser>({
      name:
        "",
      email:
        "",
      role:
        "Owner",
    });

  const [
    openDesktopMenu,
    setOpenDesktopMenu,
  ] =
    useState<
      ParentMenuId |
      null
    >(
      null,
    );

  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] =
    useState(
      false,
    );

  const [
    accountMenuOpen,
    setAccountMenuOpen,
  ] =
    useState(
      false,
    );

  const desktopNavRef =
    useRef<HTMLDivElement>(
      null,
    );

  const accountRef =
    useRef<HTMLDivElement>(
      null,
    );

  useEffect(() => {
    setOpenDesktopMenu(
      null,
    );

    setMobileMenuOpen(
      false,
    );

    setAccountMenuOpen(
      false,
    );
  }, [
    pathname,
  ]);

  useEffect(() => {
    function handlePointerDown(
      event:
        MouseEvent,
    ) {
      const target =
        event.target as Node;

      if (
        desktopNavRef.current &&
        !desktopNavRef.current.contains(
          target,
        )
      ) {
        setOpenDesktopMenu(
          null,
        );
      }

      if (
        accountRef.current &&
        !accountRef.current.contains(
          target,
        )
      ) {
        setAccountMenuOpen(
          false,
        );
      }
    }

    document.addEventListener(
      "mousedown",
      handlePointerDown,
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handlePointerDown,
      );
    };
  }, []);

  useEffect(() => {
    if (
      !slug
    ) {
      return;
    }

    let cancelled =
      false;

    async function verifyAccess() {
      setIsCheckingAuth(
        true,
      );

      try {
        const response =
          await fetch(
            "/api/auth/session",
            {
              cache:
                "no-store",
              credentials:
                "include",
            },
          );

        const data =
          await response.json();

        if (
          cancelled
        ) {
          return;
        }

        if (
          !response.ok ||
          !data.authenticated ||
          !data.user
        ) {
          setIsAuthorized(
            false,
          );

          router.replace(
            `/login?error=session_expired&returnTo=${encodeURIComponent(
              pathname,
            )}`,
          );

          return;
        }

        const sessionSlug =
          String(
            data.user.slug ??
              "",
          );

        const role =
          String(
            data.user.role ??
              "",
          );

        if (
          !sessionSlug
        ) {
          setIsAuthorized(
            false,
          );

          router.replace(
            "/login?error=invalid_tenant",
          );

          return;
        }

        if (
          sessionSlug !==
          slug
        ) {
          setIsAuthorized(
            false,
          );

          router.replace(
            getHomeForRole(
              sessionSlug,
              role,
            ),
          );

          return;
        }

        if (
          role.toLowerCase() !==
          "owner"
        ) {
          setIsAuthorized(
            false,
          );

          router.replace(
            getHomeForRole(
              sessionSlug,
              role,
            ),
          );

          return;
        }

        setAdminUser({
          id:
            data.user.id,
          name:
            String(
              data.user.name ??
                "",
            ),
          email:
            String(
              data.user.email ??
                "",
            ),
          role:
            role ||
            "Owner",
        });

        setIsAuthorized(
          true,
        );
      } catch (
        error
      ) {
        console.error(
          "[ADMIN_SESSION_ERROR]",
          error,
        );

        if (
          !cancelled
        ) {
          setIsAuthorized(
            false,
          );

          router.replace(
            `/login?error=session_expired&returnTo=${encodeURIComponent(
              pathname,
            )}`,
          );
        }
      } finally {
        if (
          !cancelled
        ) {
          setIsCheckingAuth(
            false,
          );
        }
      }
    }

    void verifyAccess();

    return () => {
      cancelled =
        true;
    };
  }, [
    pathname,
    router,
    slug,
  ]);

  const navigateTo =
    (
      route:
        AdminRoute,
    ) => {
      setOpenDesktopMenu(
        null,
      );

      setMobileMenuOpen(
        false,
      );

      router.push(
        `/${slug}/admin/${route}`,
      );
    };

  const handleLogout =
    async () => {
      try {
        await fetch(
          "/api/auth/logout",
          {
            method:
              "POST",
            credentials:
              "include",
          },
        );
      } finally {
        router.replace(
          "/login",
        );

        router.refresh();
      }
    };

  if (
    isCheckingAuth
  ) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#f3f3ef] px-6">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5 size-14 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm">
            <Image
              src={
                KALOO_BRAND.logo
              }
              alt="KALOO POS"
              fill
              priority
              unoptimized
              sizes="56px"
              className="object-contain p-2"
            />
          </div>

          <Loader2 className="mb-4 size-6 animate-spin text-black" />

          <p className="text-sm font-extrabold text-black/70">
            {
              t.checking
            }
          </p>

          <p className="mt-2 text-sm text-black/38">
            {
              t.checkingDescription
            }
          </p>
        </div>
      </div>
    );
  }

  if (
    !isAuthorized
  ) {
    return null;
  }

  return (
    <div className="min-h-[100dvh] bg-[#f3f3ef] text-[#171717]">
      {/* =========================================================
          DESKTOP / GLOBAL TOP BAR
          ========================================================= */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#171717] text-white shadow-[0_1px_0_rgba(255,255,255,0.03)]">
        <div className="mx-auto flex h-[72px] max-w-[1680px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          {/* BRAND */}
          <button
            type="button"
            onClick={() =>
              navigateTo(
                "dashboard",
              )
            }
            className="flex min-w-0 shrink-0 items-center gap-3 text-left"
          >
            <div className="relative size-10 overflow-hidden rounded-xl bg-white">
              <Image
                src={
                  KALOO_BRAND.logo
                }
                alt="KALOO POS"
                fill
                priority
                unoptimized
                sizes="40px"
                className="object-contain p-1.5"
              />
            </div>

            <div className="hidden min-w-0 xl:block">
              <p className="truncate text-[13px] font-black tracking-[0.14em]">
                KALOO POS
              </p>

              <p className="mt-0.5 truncate text-[11px] font-semibold text-white/38">
                {
                  t.workspace
                }
              </p>
            </div>
          </button>

          <div className="mx-1 hidden h-7 w-px bg-white/10 lg:block xl:mx-3" />

          {/* DESKTOP NAVIGATION */}
          <div
            ref={
              desktopNavRef
            }
            className="hidden min-w-0 flex-1 items-center gap-1 lg:flex"
          >
            <button
              type="button"
              onClick={() =>
                navigateTo(
                  "dashboard",
                )
              }
              className={[
                "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition",
                activeRoute ===
                "dashboard"
                  ? "bg-white text-black"
                  : "text-white/58 hover:bg-white/8 hover:text-white",
              ].join(
                " ",
              )}
            >
              <LayoutDashboard
                size={
                  15
                }
              />

              {
                t.dashboard
              }
            </button>

            {PARENT_MENUS.map(
              (
                parent,
              ) => {
                const ParentIcon =
                  parent.icon;

                const parentActive =
                  activeParent ===
                  parent.id;

                const isOpen =
                  openDesktopMenu ===
                  parent.id;

                const parentCopy =
                  t.parent[
                    parent.id
                  ];

                return (
                  <div
                    key={
                      parent.id
                    }
                    className="relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDesktopMenu(
                          (
                            current,
                          ) =>
                            current ===
                            parent.id
                              ? null
                              : parent.id,
                        )
                      }
                      className={[
                        "inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition",
                        parentActive ||
                        isOpen
                          ? "bg-white text-black"
                          : "text-white/58 hover:bg-white/8 hover:text-white",
                      ].join(
                        " ",
                      )}
                    >
                      <ParentIcon
                        size={
                          15
                        }
                      />

                      {
                        parentCopy.label
                      }

                      <ChevronDown
                        size={
                          13
                        }
                        className={[
                          "transition-transform",
                          isOpen
                            ? "rotate-180"
                            : "",
                        ].join(
                          " ",
                        )}
                      />
                    </button>

                    <AnimatePresence>
                      {isOpen && (
                        <motion.div
                          initial={{
                            opacity:
                              0,
                            y:
                              8,
                            scale:
                              0.98,
                          }}
                          animate={{
                            opacity:
                              1,
                            y:
                              0,
                            scale:
                              1,
                          }}
                          exit={{
                            opacity:
                              0,
                            y:
                              8,
                            scale:
                              0.98,
                          }}
                          transition={{
                            duration:
                              0.15,
                          }}
                          className="absolute left-0 top-[52px] w-[330px] overflow-hidden rounded-[22px] border border-black/10 bg-white p-2 text-black shadow-[0_24px_70px_rgba(0,0,0,0.18)]"
                        >
                          <div className="border-b border-black/8 px-3 pb-3 pt-2">
                            <p className="text-sm font-black">
                              {
                                parentCopy.label
                              }
                            </p>

                            <p className="mt-1 text-[12px] leading-5 text-black/42">
                              {
                                parentCopy.description
                              }
                            </p>
                          </div>

                          <div className="grid gap-1 pt-2">
                            {parent.children.map(
                              (
                                child,
                              ) => {
                                const ChildIcon =
                                  child.icon;

                                const [
                                  label,
                                  description,
                                ] =
                                  t.nav[
                                    child.id
                                  ];

                                const active =
                                  child.id ===
                                  activeRoute;

                                return (
                                  <button
                                    key={
                                      child.id
                                    }
                                    type="button"
                                    onClick={() =>
                                      navigateTo(
                                        child.id,
                                      )
                                    }
                                    className={[
                                      "group grid grid-cols-[42px_1fr_auto] items-center gap-3 rounded-2xl px-2.5 py-2.5 text-left transition",
                                      active
                                        ? "bg-[#171717] text-white"
                                        : "hover:bg-[#f3f3ef]",
                                    ].join(
                                      " ",
                                    )}
                                  >
                                    <span
                                      className={[
                                        "flex size-10 items-center justify-center rounded-xl",
                                        active
                                          ? "bg-white/10"
                                          : "bg-[#ecece8] text-black/55",
                                      ].join(
                                        " ",
                                      )}
                                    >
                                      <ChildIcon
                                        size={
                                          16
                                        }
                                      />
                                    </span>

                                    <span className="min-w-0">
                                      <span className="block truncate text-[13px] font-extrabold">
                                        {
                                          label
                                        }
                                      </span>

                                      <span
                                        className={[
                                          "mt-0.5 block truncate text-[11px]",
                                          active
                                            ? "text-white/45"
                                            : "text-black/38",
                                        ].join(
                                          " ",
                                        )}
                                      >
                                        {
                                          description
                                        }
                                      </span>
                                    </span>

                                    <ChevronRight
                                      size={
                                        14
                                      }
                                      className={
                                        active
                                          ? "text-white/40"
                                          : "text-black/20 transition group-hover:translate-x-0.5 group-hover:text-black/50"
                                      }
                                    />
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              },
            )}
          </div>

          {/* RIGHT ACTIONS */}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              aria-label={
                t.language
              }
              onClick={() =>
                setLocale(
                  locale ===
                    "id"
                    ? "en"
                    : "id",
                )
              }
              className="hidden min-h-10 items-center gap-2 rounded-full border border-white/12 px-3 text-[12px] font-extrabold text-white/68 transition hover:bg-white/8 hover:text-white sm:inline-flex"
            >
              <Languages
                size={
                  15
                }
              />

              {
                locale.toUpperCase()
              }
            </button>

            <button
              type="button"
              onClick={() =>
                router.push(
                  `/${slug}/profile`,
                )
              }
              className="hidden min-h-10 items-center gap-2 rounded-full bg-white px-4 text-[12px] font-extrabold text-black transition hover:bg-[#ecece8] xl:inline-flex"
            >
              {
                t.customerMenu
              }

              <ExternalLink
                size={
                  13
                }
              />
            </button>

            {/* ACCOUNT */}
            <div
              ref={
                accountRef
              }
              className="relative hidden sm:block"
            >
              <button
                type="button"
                onClick={() =>
                  setAccountMenuOpen(
                    (
                      current,
                    ) =>
                      !current,
                  )
                }
                className={[
                  "flex min-h-10 items-center gap-2 rounded-full border px-2 pr-3 transition",
                  accountMenuOpen
                    ? "border-white/30 bg-white/10"
                    : "border-white/12 hover:bg-white/8",
                ].join(
                  " ",
                )}
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-white text-[11px] font-black text-black">
                  {
                    initials(
                      adminUser.name,
                    )
                  }
                </span>

                <span className="hidden max-w-[140px] truncate text-[12px] font-bold text-white/78 2xl:block">
                  {
                    adminUser.name ||
                    t.owner
                  }
                </span>

                <ChevronDown
                  size={
                    13
                  }
                  className={[
                    "text-white/40 transition-transform",
                    accountMenuOpen
                      ? "rotate-180"
                      : "",
                  ].join(
                    " ",
                  )}
                />
              </button>

              <AnimatePresence>
                {accountMenuOpen && (
                  <motion.div
                    initial={{
                      opacity:
                        0,
                      y:
                        8,
                      scale:
                        0.98,
                    }}
                    animate={{
                      opacity:
                        1,
                      y:
                        0,
                      scale:
                        1,
                    }}
                    exit={{
                      opacity:
                        0,
                      y:
                        8,
                      scale:
                        0.98,
                    }}
                    transition={{
                      duration:
                        0.15,
                    }}
                    className="absolute right-0 top-[52px] w-[290px] overflow-hidden rounded-[22px] border border-black/10 bg-white p-2 text-black shadow-[0_24px_70px_rgba(0,0,0,0.18)]"
                  >
                    <div className="rounded-2xl bg-[#f3f3ef] p-4">
                      <div className="flex items-center gap-3">
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#171717] text-[12px] font-black text-white">
                          {
                            initials(
                              adminUser.name,
                            )
                          }
                        </span>

                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-black">
                            {
                              adminUser.name ||
                              t.owner
                            }
                          </p>

                          <p className="mt-0.5 truncate text-[11px] text-black/40">
                            {
                              adminUser.email
                            }
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2 text-[11px] font-bold text-black/42">
                        <ShieldCheck
                          size={
                            14
                          }
                        />

                        {
                          t.secure
                        }
                      </div>
                    </div>

                    <div className="mt-2 grid gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/${slug}/profile`,
                          )
                        }
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[12px] font-bold text-black/58 transition hover:bg-[#f3f3ef] hover:text-black"
                      >
                        <ExternalLink
                          size={
                            15
                          }
                        />

                        <span className="flex-1">
                          {
                            t.customerMenu
                          }
                        </span>

                        <ChevronRight
                          size={
                            13
                          }
                          className="text-black/22"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={
                          handleLogout
                        }
                        className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[12px] font-bold text-red-600 transition hover:bg-red-50"
                      >
                        <LogOut
                          size={
                            15
                          }
                        />

                        {
                          t.logout
                        }
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              aria-label={
                t.openMenu
              }
              onClick={() =>
                setMobileMenuOpen(
                  true,
                )
              }
              className="flex size-10 items-center justify-center rounded-full border border-white/12 text-white lg:hidden"
            >
              <Menu
                size={
                  18
                }
              />
            </button>
          </div>
        </div>
      </header>

      {/* =========================================================
          PAGE CONTEXT BAR
          ========================================================= */}
      <div className="border-b border-black/[0.07] bg-white/92 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[68px] max-w-[1680px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-black/36">
              <span>
                {
                  t.workspace
                }
              </span>

              <ChevronRight
                size={
                  13
                }
                className="text-black/20"
              />

              {activeParent && (
                <>
                  <span className="hidden sm:inline">
                    {
                      t.parent[
                        activeParent
                      ].label
                    }
                  </span>

                  <ChevronRight
                    size={
                      13
                    }
                    className="hidden text-black/20 sm:block"
                  />
                </>
              )}

              <span className="truncate text-black/58">
                {
                  t.page[
                    activeRoute
                  ]
                }
              </span>
            </div>

            <h1 className="mt-1 truncate text-[18px] font-black tracking-[-0.025em] sm:text-[20px]">
              {
                t.page[
                  activeRoute
                ]
              }
            </h1>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <span className="rounded-full border border-black/8 bg-[#f3f3ef] px-3 py-2 text-[11px] font-bold text-black/42">
              /
              {
                slug
              }
            </span>

            <span className="inline-flex items-center gap-2 rounded-full border border-black/8 bg-white px-3 py-2 text-[11px] font-bold text-black/48">
              <ShieldCheck
                size={
                  13
                }
              />

              {
                adminUser.role ||
                t.owner
              }
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================
          CONTENT CANVAS
          ========================================================= */}
      <main className="mx-auto w-full max-w-[1680px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8 lg:py-8">
        <div className="min-h-[calc(100dvh-188px)] rounded-[26px] border border-black/[0.07] bg-[#fbfbf9] p-4 shadow-[0_1px_0_rgba(0,0,0,0.02)] sm:p-6 lg:rounded-[30px] lg:p-8">
          {
            children
          }
        </div>
      </main>

      {/* =========================================================
          MOBILE NAVIGATION DRAWER
          ========================================================= */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.button
              type="button"
              aria-label={
                t.closeMenu
              }
              initial={{
                opacity:
                  0,
              }}
              animate={{
                opacity:
                  1,
              }}
              exit={{
                opacity:
                  0,
              }}
              onClick={() =>
                setMobileMenuOpen(
                  false,
                )
              }
              className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] lg:hidden"
            />

            <motion.aside
              initial={{
                x:
                  "100%",
              }}
              animate={{
                x:
                  0,
              }}
              exit={{
                x:
                  "100%",
              }}
              transition={{
                type:
                  "spring",
                stiffness:
                  360,
                damping:
                  34,
              }}
              className="fixed inset-y-0 right-0 z-[80] flex w-[min(92vw,390px)] flex-col bg-[#f7f7f4] shadow-[-24px_0_70px_rgba(0,0,0,0.2)] lg:hidden"
            >
              <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-black/8 bg-white px-5">
                <div>
                  <p className="text-[13px] font-black">
                    {
                      t.mobileNavigation
                    }
                  </p>

                  <p className="mt-1 text-[11px] text-black/38">
                    {
                      t.currentPage
                    }{" "}
                    ·{" "}
                    {
                      t.page[
                        activeRoute
                      ]
                    }
                  </p>
                </div>

                <button
                  type="button"
                  aria-label={
                    t.closeMenu
                  }
                  onClick={() =>
                    setMobileMenuOpen(
                      false,
                    )
                  }
                  className="flex size-10 items-center justify-center rounded-full border border-black/10 bg-white"
                >
                  <X
                    size={
                      17
                    }
                  />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <button
                  type="button"
                  onClick={() =>
                    navigateTo(
                      "dashboard",
                    )
                  }
                  className={[
                    "grid min-h-14 w-full grid-cols-[42px_1fr_auto] items-center gap-3 rounded-2xl px-3 text-left",
                    activeRoute ===
                    "dashboard"
                      ? "bg-[#171717] text-white"
                      : "bg-white text-black",
                  ].join(
                    " ",
                  )}
                >
                  <span
                    className={[
                      "flex size-10 items-center justify-center rounded-xl",
                      activeRoute ===
                      "dashboard"
                        ? "bg-white/10"
                        : "bg-[#efefeb]",
                    ].join(
                      " ",
                    )}
                  >
                    <LayoutDashboard
                      size={
                        16
                      }
                    />
                  </span>

                  <span className="text-[13px] font-black">
                    {
                      t.dashboard
                    }
                  </span>

                  <ChevronRight
                    size={
                      14
                    }
                    className={
                      activeRoute ===
                      "dashboard"
                        ? "text-white/38"
                        : "text-black/22"
                    }
                  />
                </button>

                <div className="mt-4 space-y-4">
                  {PARENT_MENUS.map(
                    (
                      parent,
                    ) => {
                      const ParentIcon =
                        parent.icon;

                      const parentCopy =
                        t.parent[
                          parent.id
                        ];

                      return (
                        <section
                          key={
                            parent.id
                          }
                          className="rounded-[22px] border border-black/8 bg-white p-2"
                        >
                          <div className="flex items-center gap-3 px-2 py-2">
                            <span className="flex size-9 items-center justify-center rounded-xl bg-[#efefeb] text-black/55">
                              <ParentIcon
                                size={
                                  15
                                }
                              />
                            </span>

                            <div>
                              <p className="text-[13px] font-black">
                                {
                                  parentCopy.label
                                }
                              </p>

                              <p className="mt-0.5 text-[11px] text-black/38">
                                {
                                  parentCopy.description
                                }
                              </p>
                            </div>
                          </div>

                          <div className="mt-1 grid gap-1">
                            {parent.children.map(
                              (
                                child,
                              ) => {
                                const ChildIcon =
                                  child.icon;

                                const [
                                  label,
                                  description,
                                ] =
                                  t.nav[
                                    child.id
                                  ];

                                const active =
                                  child.id ===
                                  activeRoute;

                                return (
                                  <button
                                    key={
                                      child.id
                                    }
                                    type="button"
                                    onClick={() =>
                                      navigateTo(
                                        child.id,
                                      )
                                    }
                                    className={[
                                      "grid min-h-14 grid-cols-[38px_1fr_auto] items-center gap-3 rounded-2xl px-2.5 text-left transition",
                                      active
                                        ? "bg-[#171717] text-white"
                                        : "hover:bg-[#f3f3ef]",
                                    ].join(
                                      " ",
                                    )}
                                  >
                                    <span
                                      className={[
                                        "flex size-9 items-center justify-center rounded-xl",
                                        active
                                          ? "bg-white/10"
                                          : "bg-[#efefeb] text-black/50",
                                      ].join(
                                        " ",
                                      )}
                                    >
                                      <ChildIcon
                                        size={
                                          15
                                        }
                                      />
                                    </span>

                                    <span className="min-w-0">
                                      <span className="block truncate text-[12px] font-extrabold">
                                        {
                                          label
                                        }
                                      </span>

                                      <span
                                        className={[
                                          "mt-0.5 block truncate text-[10px]",
                                          active
                                            ? "text-white/42"
                                            : "text-black/35",
                                        ].join(
                                          " ",
                                        )}
                                      >
                                        {
                                          description
                                        }
                                      </span>
                                    </span>

                                    <ChevronRight
                                      size={
                                        13
                                      }
                                      className={
                                        active
                                          ? "text-white/32"
                                          : "text-black/20"
                                      }
                                    />
                                  </button>
                                );
                              },
                            )}
                          </div>
                        </section>
                      );
                    },
                  )}
                </div>
              </div>

              <div className="shrink-0 border-t border-black/8 bg-white p-4">
                <div className="flex items-center gap-3 rounded-2xl bg-[#f3f3ef] p-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#171717] text-[11px] font-black text-white">
                    {
                      initials(
                        adminUser.name,
                      )
                    }
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-black">
                      {
                        adminUser.name ||
                        t.owner
                      }
                    </p>

                    <p className="mt-0.5 truncate text-[10px] text-black/38">
                      {
                        adminUser.email
                      }
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLocale(
                        locale ===
                          "id"
                          ? "en"
                          : "id",
                      )
                    }
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-black/10 text-[12px] font-bold"
                  >
                    <Languages
                      size={
                        15
                      }
                    />

                    {
                      locale.toUpperCase()
                    }
                  </button>

                  <button
                    type="button"
                    onClick={
                      handleLogout
                    }
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-50 text-[12px] font-bold text-red-600"
                  >
                    <LogOut
                      size={
                        15
                      }
                    />

                    {
                      t.logout
                    }
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/${slug}/profile`,
                    )
                  }
                  className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#171717] text-[12px] font-bold text-white"
                >
                  {
                    t.customerMenu
                  }

                  <ExternalLink
                    size={
                      14
                    }
                  />
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
