import {
  faChartLine,
  faClockRotateLeft,
  faGauge,
  faSeedling,
  faTableList,
  faUsers,
  faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { NavLink } from "react-router-dom";

function Logo({ className }) {
  return (
    <svg viewBox="12 8 24 32" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M24 38 V22" stroke="#D4E6D5" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 22 C24 22 16 18 14 12C18 10 24 14 24 22Z" fill="#D4E6D5" />
      <path d="M24 28 C24 28 32 24 34 18C30 16 24 20 24 28Z" fill="#9AB89B" />
      <path d="M24 34 C24 34 18 31 17 26C20 24 24 27 24 34Z" fill="#6B8F6C" />
    </svg>
  )
}

const links = [
  { to: "/", label: "Dashboard", icon: faGauge },
  { to: "/forecast", label: "Forecast", icon: faChartLine },
  { to: "/fi", label: "Retirement", icon: faSeedling },
  { to: "/accounts", label: "Accounts", icon: faWallet },
  { to: "/people", label: "People", icon: faUsers },
  { to: "/bulk", label: "Data Entry", icon: faTableList },
  { to: "/history", label: "History", icon: faClockRotateLeft },
];

export default function Sidebar() {
  return (
    <nav className="w-48 bg-chrome flex flex-col shrink-0">
      {/* Brand */}
      <div className="flex items-end gap-1 px-6 pb-5">
        <Logo className="w-8 h-8" />
        <span className="text-bark text-3xl leading-none tracking-tight">
          Grove
        </span>
      </div>
      <div className="h-[3px] w-full bg-amber opacity-50 mb-4" />

      {/* Nav items */}
      <div className="flex flex-col gap-0.5 px-3">
        {links.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex items-center gap-2.5 py-2.5 border-l-[3px] border-moss text-sm font-medium rounded-sm text-bark transition-all duration-150 ${
                isActive
                  ? "opacity-100 border-l-[3px] bg-moss pl-[13px] pr-3"
                  : "opacity-60 hover:opacity-[0.85] hover:bg-white/[0.06] px-4"
              }`
            }
          >
            <FontAwesomeIcon icon={icon} className="w-3.5 shrink-0" />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
