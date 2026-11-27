export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error';
}

/** Mala poruka pri vrhu ekrana; ne blokira dodire (pointer-events: none). */
export function Toast({ toast }: { toast: ToastMessage | null }) {
  return (
    <div className="toast-host" aria-live="polite" role="status">
      {toast && (
        <div key={toast.id} className={`toast toast-${toast.kind}`}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
