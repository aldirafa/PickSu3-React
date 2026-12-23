import { z } from "zod";
import { getDb } from "@/db";
import { apiUser } from "@/lib/auth";
import { saveSelection } from "@/lib/selection";

const Body = z.object({
  requestId: z.uuid(),
  sectionIds: z.array(z.int().positive()).max(30),
  studentId: z.int().positive().optional(),
});

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host"))
    return Response.json({ message: "Asal permintaan tidak dikenal." }, { status: 403 });
  const user = await apiUser("siswa", "admin");
  if (!user)
    return Response.json(
      { code: "sesi", message: "Sesi habis. Masuk lagi untuk menyimpan." },
      { status: 401 },
    );

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ message: "Data yang dikirim tidak lengkap." }, { status: 400 });
  const { studentId, ...rest } = body.data;
  const isAdmin = user.role === "admin";
  if (isAdmin && !studentId) return Response.json({ message: "Siswa belum ditentukan." }, { status: 400 });

  const result = await saveSelection(await getDb(), {
    ...rest,
    studentId: isAdmin ? (studentId as number) : user.id,
    admin: isAdmin ? user.name : undefined,
  });
  return Response.json(result, { status: result.ok ? 200 : 409 });
}
