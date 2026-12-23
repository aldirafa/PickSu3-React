import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { Meeting } from "@/lib/schedule";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const roleEnum = pgEnum("role", ["admin", "guru", "siswa"]);
export const sourceEnum = pgEnum("enrollment_source", ["siswa", "admin"]);

export type Period = { start: string; end: string };

/** Selalu satu baris: satu database = satu sekolah. */
export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    schoolName: text("school_name").notNull(),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    academicYear: text("academic_year").notNull(),
    utcOffset: integer("utc_offset").notNull().default(7),
    days: integer("days").notNull().default(5),
    periods: jsonb("periods").$type<Period[]>().notNull(),
    logo: text("logo"),
    /** Hanya diisi oleh seed demo. Reset demo menolak jalan di database yang tidak bertanda ini. */
    isDemo: boolean("is_demo").notNull().default(false),
  },
  (t) => [check("settings_single_row", sql`${t.id} = 1`)],
);

export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  grade: text("grade").notNull(),
});

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    role: roleEnum("role").notNull(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    active: boolean("active").notNull().default(true),
    name: text("name").notNull(),
    /** NIS untuk siswa, NIP/kode untuk guru. */
    idNumber: text("id_number").notNull().default(""),
    gender: text("gender").$type<"L" | "P" | "">().notNull().default(""),
    classId: integer("class_id").references(() => classes.id, { onDelete: "restrict" }),
  },
  (t) => [index("users_role_idx").on(t.role), index("users_class_idx").on(t.classId)],
);

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: at("expires_at").notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull(),
  resetAt: at("reset_at").notNull(),
});

export const subjectGroups = pgTable("subject_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  minPick: integer("min_pick").notNull().default(0),
  maxPick: integer("max_pick"),
});

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull().unique(),
  color: text("color").notNull().default("kuning"),
  groupId: integer("group_id").references(() => subjectGroups.id, { onDelete: "set null" }),
});

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

/** Kelas mapel, misalnya GEO1: satu mapel, satu guru, satu ruangan, beberapa pertemuan. */
export const sections = pgTable(
  "sections",
  {
    id: serial("id").primaryKey(),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "restrict" }),
    code: text("code").notNull(),
    grade: text("grade").notNull(),
    teacherId: integer("teacher_id").references(() => users.id, { onDelete: "restrict" }),
    roomId: integer("room_id").references(() => rooms.id, { onDelete: "restrict" }),
    capacity: integer("capacity").notNull(),
    enrolled: integer("enrolled").notNull().default(0),
    meetings: jsonb("meetings").$type<Meeting[]>().notNull(),
  },
  (t) => [
    uniqueIndex("sections_grade_code_idx").on(t.grade, t.code),
    index("sections_teacher_idx").on(t.teacherId),
    // Pagar terakhir: apa pun yang terjadi di kode, database menolak kelas kelebihan isi.
    check("sections_seats", sql`${t.enrolled} >= 0 and ${t.enrolled} <= ${t.capacity}`),
  ],
);

/** Kapan siswa tingkat tertentu boleh memilih, dan untuk tingkat mana. */
export const windows = pgTable(
  "windows",
  {
    id: serial("id").primaryKey(),
    classGrade: text("class_grade").notNull().unique(),
    targetGrade: text("target_grade").notNull(),
    opensAt: at("opens_at").notNull(),
    closesAt: at("closes_at").notNull(),
    minSubjects: integer("min_subjects").notNull(),
    maxSubjects: integer("max_subjects").notNull(),
  },
  (t) => [
    check("windows_order", sql`${t.closesAt} > ${t.opensAt}`),
    check("windows_count", sql`${t.minSubjects} >= 1 and ${t.maxSubjects} >= ${t.minSubjects}`),
  ],
);

export const selections = pgTable("selections", {
  studentId: integer("student_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** ID dari browser. Kiriman ulang dengan ID sama tidak diproses dua kali. */
  requestId: uuid("request_id").notNull(),
  firstSavedAt: at("first_saved_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});

export const enrollments = pgTable(
  "enrollments",
  {
    studentId: integer("student_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sectionId: integer("section_id")
      .notNull()
      .references(() => sections.id, { onDelete: "restrict" }),
    source: sourceEnum("source").notNull().default("siswa"),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.studentId, t.sectionId] }),
    index("enrollments_section_idx").on(t.sectionId),
  ],
);

export const activity = pgTable(
  "activity",
  {
    id: serial("id").primaryKey(),
    at: at("at").notNull().defaultNow(),
    actor: text("actor").notNull(),
    detail: text("detail").notNull(),
  },
  (t) => [index("activity_at_idx").on(t.at)],
);
