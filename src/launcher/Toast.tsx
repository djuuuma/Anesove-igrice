export interface ToastMessage {
  id: number;
  text: string;
  kind: 'info' | 'success' | 'error' | 'znacka';
  /** Samo za „znacka“: drugi red (npr. „Slagalica · bronza“), bodovi i SVG značke. */
  sub?: string;
  pts?: string;
  svg?: string;
}

/** Mala poruka pri vrhu ekrana; ne blokira dodire (pointer-events: none). */
export function Toast({ toast }: { toast: ToastMessage | null }) {
  return (
    <div className="toast-host" aria-live="polite" role="status">
      {toast &&
        (toast.kind === 'znacka' ? (
          <div key={toast.id} className="toast toast-znacka">
            {/* SVG je naš stalni tekst (znacka.ts), ne unos korisnika. */}
            {toast.svg && <span className="toast-slika" dangerouslySetInnerHTML={{ __html: toast.svg }} />}
            <span className="toast-tekst">
              {toast.text}
              {toast.sub && <small>{toast.sub}</small>}
            </span>
            {toast.pts && <span className="toast-pts">{toast.pts}</span>}
          </div>
        ) : (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            {toast.text}
          </div>
        ))}
    </div>
  );
}
