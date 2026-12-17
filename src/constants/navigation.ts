import {
  LayoutDashboard,
  Plane,
  Users,
  ShieldCheck,
  Wrench,
  ShoppingBag,
  Settings,
} from "lucide-react";

import type { NavigationItem } from "@/types/navigation";

export const navigationItems: NavigationItem[] = [
  {
    label: "Dashboard",
    path: "/dashboard",
    description: "Airport overview",
    icon: LayoutDashboard,
  },
  {
    label: "Flights",
    path: "/flights",
    description: "Flight operations",
    icon: Plane,
  },
  {
    label: "Passengers",
    path: "/passengers",
    description: "Passenger management",
    icon: Users,
  },
  {
    label: "Security",
    path: "/security",
    description: "Security monitoring",
    icon: ShieldCheck,
  },
  {
    label: "Maintenance",
    path: "/maintenance",
    description: "Maintenance operations",
    icon: Wrench,
  },
  {
    label: "Retail",
    path: "/retail",
    description: "Retail analytics",
    icon: ShoppingBag,
  },
  {
    label: "Modules",
    path: "/modules",
    description: "Module management",
    icon: Wrench,
  },
  {
    label: "Settings",
    path: "/settings",
    description: "Simulation & sync",
    icon: Settings,
  },
];
