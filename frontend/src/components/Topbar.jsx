import { useEffect, useState } from "react";
import { LuSearch, LuTriangleAlert, LuMenu } from "react-icons/lu";

export default function Topbar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  accidentCount,
  onOpenIncidents,
  onOpenMobileMenu,
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateText = now.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeText = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && onSearchSubmit) {
      onSearchSubmit();
    }
  };

  return (
    <header className="rg-topbar">
      <div className="rg-topbar-left">
        <button
          type="button"
          className="rg-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <LuMenu size={18} />
        </button>

        <div className="rg-search-box">
          <LuSearch className="rg-search-icon" />
          <input
            type="search"
            className="rg-search-input"
            placeholder="Search incident ID, footage filename, or vehicle class..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label="Search incidents and videos"
          />
        </div>
      </div>

      <div className="rg-topbar-right">
        <button
          type="button"
          className="rg-alert-pill"
          onClick={onOpenIncidents}
          title="View recorded accident incidents"
        >
          <span className="rg-dot err rg-red-pulse" />
          <LuTriangleAlert size={14} />
          <span>{accidentCount} Accident Records</span>
        </button>

        <div className="rg-clock">
          <span className="rg-clock-date">{dateText}</span>
          <span className="rg-clock-time">{timeText}</span>
        </div>

        <div className="rg-operator-badge" title="Operations Console">
          <span className="rg-operator-avatar">RG</span>
          <span className="rg-operator-name">Ops Center</span>
        </div>
      </div>
    </header>
  );
}

