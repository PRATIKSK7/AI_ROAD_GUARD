import { LuCheck, LuTriangleAlert, LuInfo, LuX } from "react-icons/lu";

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="rg-toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.variant === "red"
            ? LuTriangleAlert
            : t.variant === "green"
            ? LuCheck
            : LuInfo;
        return (
          <div key={t.id} className={`rg-toast ${t.variant || "cyan"}`}>
            <Icon
              size={17}
              style={{
                flexShrink: 0,
                marginTop: 2,
                color:
                  t.variant === "red"
                    ? "var(--red)"
                    : t.variant === "green"
                    ? "var(--green)"
                    : "var(--cyan)",
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{t.title}</div>
              {t.message && (
                <div style={{ color: "var(--text-secondary)", fontSize: 12, marginTop: 2 }}>
                  {t.message}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              style={{
                background: "none",
                border: "none",
                color: "var(--text-secondary)",
                cursor: "pointer",
              }}
              aria-label="Close notification"
            >
              <LuX size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

