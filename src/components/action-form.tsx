"use client";

import { type ReactNode, startTransition, useActionState, useEffect, useRef } from "react";
import { Notice } from "./ui";

export type Credential = { name: string; username: string; password: string };
export type ActionState = { ok: boolean; message: string; credentials?: Credential[] } | null;
type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

/** Form aksi server yang isiannya tidak hilang saat gagal. */
export function ActionForm({
  action,
  submit,
  children,
  className = "space-y-4",
  compact,
  clearOnSuccess,
  confirm,
}: {
  action: Action;
  submit: string;
  children?: ReactNode;
  className?: string;
  compact?: boolean;
  clearOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && clearOnSuccess) ref.current?.reset();
  }, [state, clearOnSuccess]);
  return (
    <form
      ref={ref}
      action={dispatch}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <button type="submit" disabled={pending} className={compact ? "tombol-tipis" : "tombol"}>
        {pending ? "Menyimpan…" : submit}
      </button>
      <div aria-live="polite" className="empty:hidden">
        {state && !pending && (
          <Notice tone={state.ok ? "beres" : "salah"}>
            <p>{state.message}</p>
            {state.credentials && state.credentials.length > 0 && <Credentials list={state.credentials} />}
          </Notice>
        )}
      </div>
    </form>
  );
}

// Awali sel yang bisa dibaca Excel sebagai rumus dengan tanda kutip.
const cell = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

function Credentials({ list }: { list: Credential[] }) {
  const download = () => {
    const rows = [
      ["Nama", "Username", "Password awal"],
      ...list.map((c) => [c.name, c.username, c.password]),
    ];
    const url = URL.createObjectURL(
      new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}`], { type: "text/csv" }),
    );
    Object.assign(document.createElement("a"), { href: url, download: "password-awal.csv" }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mt-3 space-y-3">
      <dl className="space-y-1">
        {list.slice(0, 5).map((c) => (
          <div key={c.username} className="flex flex-wrap gap-x-3">
            <dt>{c.username}</dt>
            <dd className="font-semibold select-all">{c.password}</dd>
          </div>
        ))}
      </dl>
      {list.length > 5 && <p>dan {list.length - 5} akun lain di berkas unduhan.</p>}
      <button type="button" onClick={download} className="tombol-tipis">
        Unduh daftar password
      </button>
    </div>
  );
}
