import type { FloorToastState } from "../types/venue";

interface FloorToastProps {
  toast: FloorToastState | null;
}

export function FloorToast({ toast }: FloorToastProps) {
  if (!toast) return null;

  return (
    <div key={toast.id} className={`floor-toast ${toast.dir}`}>
      {toast.text}
    </div>
  );
}