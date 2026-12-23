import "server-only";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { Period, settings } from "@/db/schema";
import type { roster, SectionRow } from "./data";
import { dayName, meetingText } from "./schedule";
import { formatDay } from "./time";

type School = typeof settings.$inferSelect;
const HEX: Record<string, string> = {
  kuning: "#f9d648",
  jingga: "#f7a35c",
  merahmuda: "#f59ab8",
  hijau: "#86cf84",
  toska: "#69ccc5",
  biru: "#94bdf6",
  ungu: "#bda6f0",
  cokelat: "#d6b48c",
};

const s = StyleSheet.create({
  page: { padding: 36, paddingBottom: 48, fontFamily: "Helvetica", fontSize: 9.5, color: "#16204f" },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottom: "1.5 solid #16204f",
    paddingBottom: 8,
  },
  logo: { width: 38, height: 38, objectFit: "contain" },
  school: { fontFamily: "Helvetica-Bold", fontSize: 13, marginBottom: 4 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 14, marginTop: 14, marginBottom: 3 },
  sub: { marginBottom: 10, gap: 3 },
  bold: { fontFamily: "Helvetica-Bold" },
  tr: { flexDirection: "row", borderBottom: "0.5 solid #bcc5cf", minHeight: 18, alignItems: "stretch" },
  th: { fontFamily: "Helvetica-Bold", backgroundColor: "#e4e8ed" },
  td: { padding: 4 },
  box: { borderLeftWidth: 0.5, borderLeftColor: "#bcc5cf", borderLeftStyle: "solid" },
  foot: { position: "absolute", bottom: 24, left: 36, right: 36, fontSize: 8, color: "#56616e" },
});

/** Kepala surat dan judul diulang di setiap halaman. */
export function Sheet({
  school,
  title,
  sub,
  landscape,
  children,
}: {
  school: School;
  title: string;
  sub?: string;
  landscape?: boolean;
  children: ReactNode;
}) {
  return (
    <Page size="A4" orientation={landscape ? "landscape" : "portrait"} style={s.page}>
      <View style={s.head} fixed>
        {school.logo && <Image src={school.logo} style={s.logo} />}
        <View>
          <Text style={s.school}>{school.schoolName}</Text>
          <Text>{[school.address, school.city].filter(Boolean).join(", ")}</Text>
        </View>
      </View>
      <Text style={s.title}>{title}</Text>
      <View style={s.sub}>
        {[`Tahun ajaran ${school.academicYear}`, ...(sub?.split("\n") ?? [])].map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </View>
      {children}
      <Text
        style={s.foot}
        fixed
        render={({ pageNumber, totalPages }) =>
          `Dicetak ${formatDay(new Date(), school.utcOffset)}. Halaman ${pageNumber} dari ${totalPages}`
        }
      />
    </Page>
  );
}

type Column = { label: string; width: string };
export function Table({ columns, rows }: { columns: Column[]; rows: (string | number | null)[][] }) {
  return (
    <View>
      <View style={[s.tr, s.th]} fixed>
        {columns.map((c, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: kolom kehadiran tidak berlabel
          <Text key={i} style={[s.td, { width: c.width }]}>
            {c.label}
          </Text>
        ))}
      </View>
      {rows.map((row, r) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: dokumen statis
        <View key={r} style={s.tr} wrap={false}>
          {columns.map((c, i) => (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: dokumen statis
              key={i}
              style={[s.td, { width: c.width }, c.label === "" ? s.box : {}]}
            >
              <Text>{row[i] ?? ""}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const ROW = 30;
const TOP = 18;
export function Week({ items, days, periods }: { items: SectionRow[]; days: number; periods: Period[] }) {
  const left = 58;
  const width = 465 / days;
  return (
    <View style={{ height: TOP + ROW * periods.length, marginBottom: 14, position: "relative" }} wrap={false}>
      {Array.from({ length: days }, (_, d) => d + 1).map((d) => (
        <Text
          key={d}
          style={[s.bold, { position: "absolute", left: left + (d - 1) * width, width, textAlign: "center" }]}
        >
          {dayName(d)}
        </Text>
      ))}
      {periods.map((p, i) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: urutan jam adalah identitasnya
          key={i}
          style={{
            position: "absolute",
            top: TOP + i * ROW,
            left: 0,
            right: 0,
            height: ROW,
            borderTop: "0.5 solid #bcc5cf",
            paddingTop: 4,
          }}
        >
          <Text style={s.bold}>Jam {i + 1}</Text>
          {p.start ? (
            <Text style={{ fontSize: 7 }}>
              {p.start}–{p.end}
            </Text>
          ) : null}
        </View>
      ))}
      {items.flatMap((item) =>
        item.meetings.map((m) => (
          <View
            key={`${item.id}-${m.day}-${m.from}`}
            style={{
              position: "absolute",
              left: left + (m.day - 1) * width + 2,
              top: TOP + (m.from - 1) * ROW + 2,
              width: width - 4,
              height: (m.to - m.from + 1) * ROW - 4,
              backgroundColor: HEX[item.color] ?? "#e4e8ed",
              padding: 4,
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            <Text style={s.bold}>{item.code}</Text>
            {m.to > m.from && <Text style={{ fontSize: 7.5 }}>{item.room}</Text>}
          </View>
        )),
      )}
    </View>
  );
}

const ATTENDANCE = 8;
export function RosterSheet({
  school,
  section,
  rows,
}: {
  school: School;
  section: SectionRow;
  rows: Awaited<ReturnType<typeof roster>>;
}) {
  return (
    <Sheet
      school={school}
      title={`Daftar siswa ${section.code}, kelas ${section.grade}`}
      sub={`${section.subject}\nGuru: ${section.teacher ?? "belum ditentukan"}\nRuangan: ${section.room ?? "belum ditentukan"}\n${meetingText(section.meetings)}. ${rows.length} siswa`}
    >
      <Table
        columns={[
          { label: "No.", width: "6%" },
          { label: "Nama", width: "34%" },
          { label: "No. induk", width: "14%" },
          { label: "Kelas", width: "9%" },
          { label: "L/P", width: "6%" },
          ...Array.from({ length: ATTENDANCE }, () => ({ label: "", width: `${31 / ATTENDANCE}%` })),
        ]}
        rows={rows.map((r, i) => [i + 1, r.name, r.idNumber, r.className, r.gender])}
      />
    </Sheet>
  );
}

export { Document };
