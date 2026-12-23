import { removeItem } from "@/app/admin/actions";
import { ActionForm } from "./action-form";

export function DeleteButton({ kind, id, name }: { kind: string; id: number; name: string }) {
  return (
    <ActionForm action={removeItem} submit="Hapus" compact className="space-y-2" confirm={`Hapus ${name}?`}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="name" value={name} />
    </ActionForm>
  );
}
