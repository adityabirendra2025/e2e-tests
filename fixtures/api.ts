import { config } from '../config';

/**
 * Thin typed helpers hitting the real backends directly — used for test
 * setup/teardown only. Assertions always go through the UI; this exists so a
 * test doesn't have to drive three form screens just to get into a known
 * starting state. Endpoint shapes mirror apps/admin/src/services/*.ts in
 * school-portal-ui as of the attendance/timetable work — see that repo if
 * these ever drift from the real contract.
 */

const md = config.masterDataUrl;
const student = config.studentServiceUrl;
const admission = config.admissionServiceUrl;
const tenant = config.tenantId;

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${res.status} ${res.statusText} — ${body}`);
  }
  return res.json() as Promise<T>;
}

// master-data-service responses are NOT envelope-wrapped.
async function mdGet<T>(path: string): Promise<T> {
  return json<T>(await fetch(`${md}/api/tenants/${tenant}${path}`));
}
async function mdSend<T>(path: string, method: string, body?: unknown): Promise<T> {
  return json<T>(
    await fetch(`${md}/api/tenants/${tenant}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  );
}

// student-service and admission-service wrap successful bodies in {data: ...}.
async function envelope<T>(res: Response): Promise<T> {
  const body = await json<{ data: T }>(res);
  return body.data;
}
async function studentGet<T>(path: string): Promise<T> {
  return envelope<T>(await fetch(`${student}/api/tenants/${tenant}${path}`));
}
async function studentSend<T>(path: string, method: string, body?: unknown): Promise<T> {
  return envelope<T>(
    await fetch(`${student}/api/tenants/${tenant}${path}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  );
}

export interface ClassSection {
  id: number;
  className: string;
  section: string;
  displayName: string;
  classTeacherId?: number;
  capacity: number;
  currentStrength: number;
  roomNumber?: string;
  academicYearId: number;
  isActive: boolean;
}
export interface Subject {
  id: number;
  name: string;
  code: string;
}
export interface Room {
  id: number;
  roomNumber: string;
  name: string;
  capacity: number;
  usageType: 'SHARED' | 'DEDICATED';
  /** Room deletion is a soft-delete (isActive: false) — the tenant accumulates deactivated
   * rooms from prior test runs, so fixture lookups should filter to active ones. */
  isActive: boolean;
}
export interface AcademicYear {
  id: number;
  name: string;
  status: 'CURRENT' | 'ARCHIVED' | 'UPCOMING';
  startDate: string;
  endDate: string;
}
export type RecruitmentStatus =
  | 'NEW'
  | 'SCREENING'
  | 'INTERVIEW_SCHEDULED'
  | 'SELECTED'
  | 'REJECTED'
  | 'OFFER_SENT'
  | 'JOINED';
export interface RecruitmentApplication {
  id: number;
  applicationNumber: string;
  applicantName: string;
  status: RecruitmentStatus;
}
export interface PeriodDefinition {
  id: number;
  orderIndex: number;
  startTime: string;
  endTime: string;
}
export interface Teacher {
  id: number;
  applicantName: string;
  category: string | null;
  status: string;
}
export interface TimetableSlot {
  id: number;
  classSectionId: number;
  day: string;
  periodId: number;
  subjectId: number;
  staffId?: number;
  roomId?: number;
}
export interface SyllabusUnit {
  id: number;
  subjectId: number;
  title: string;
}
export interface ChapterCoverageEntry {
  id: number;
  classSectionId: number;
  subjectId: number;
  syllabusUnitId: number;
  date: string;
  periodId: number;
  status: string;
  completionPercent: number;
}
export interface AttendanceStatusType {
  id: string;
  name: string;
  isDefault: boolean;
}
export interface AttendanceRecord {
  id: number;
  studentId: number;
  classSectionId: number;
  date: string;
  statusTypeId: string;
}
export interface Student {
  id: number;
  firstName: string;
  lastName: string;
  currentClassSectionId: number | null;
}

export const api = {
  // ── Reference data (fixture lookups — never mutated) ───────────────────────
  async listClassSections(): Promise<ClassSection[]> {
    return (await mdGet<{ content: ClassSection[] }>('/class-sections')).content;
  },
  async findClassSectionByName(displayName: string): Promise<ClassSection> {
    const section = (await api.listClassSections()).find((s) => s.displayName === displayName);
    if (!section) throw new Error(`No class section named '${displayName}' — check the tenant's seed data.`);
    return section;
  },
  async listSubjects(): Promise<Subject[]> {
    return (await mdGet<{ content: Subject[] }>('/subjects')).content;
  },
  async listRooms(): Promise<Room[]> {
    // size=100, not the bare default page — room "delete" is a soft-delete (isActive: false),
    // so the tenant accumulates deactivated rooms from every prior spec run, and an unpaginated
    // fetch can silently truncate before reaching any of the still-active seeded ones.
    return (await mdGet<{ content: Room[] }>('/rooms?size=100')).content;
  },
  async createRoom(input: { roomNumber: string; name: string; capacity: number; type: string; usageType?: string }): Promise<Room> {
    return mdSend<Room>('/rooms', 'POST', input);
  },
  async deleteRoom(id: number): Promise<void> {
    await fetch(`${md}/api/tenants/${tenant}/rooms/${id}`, { method: 'DELETE' });
  },
  async listAcademicYears(): Promise<AcademicYear[]> {
    return (await mdGet<{ content: AcademicYear[] }>('/academic-years')).content;
  },
  async listPeriods(): Promise<PeriodDefinition[]> {
    return mdGet<PeriodDefinition[]>('/timetable/periods');
  },
  /** A JOINED recruitment application in admission-service IS the employee record — see toEmployee() in school-portal-ui. */
  async listTeachers(): Promise<Teacher[]> {
    const page = await envelope<{ content: Teacher[] }>(
      await fetch(`${admission}/api/tenants/${tenant}/recruitment?status=JOINED`),
    );
    // category is null on rows seeded before that column existed — school-portal-ui's own
    // toEmployee() mapper defaults it to TEACHER for exactly this reason; match that here too.
    return page.content.filter((t) => (t.category ?? 'TEACHER') === 'TEACHER');
  },
  async listStudents(): Promise<Student[]> {
    const page = await studentGet<{ content: Student[] }>('/students?size=100');
    return page.content;
  },

  // ── Class sections (setup/teardown) ─────────────────────────────────────
  async createClassSection(input: {
    className: string;
    section: string;
    academicYearId: number;
    capacity: number;
    roomNumber?: string;
    classTeacherId?: number;
  }): Promise<ClassSection> {
    return mdSend<ClassSection>('/class-sections', 'POST', input);
  },
  async deleteClassSection(id: number): Promise<void> {
    await fetch(`${md}/api/tenants/${tenant}/class-sections/${id}`, { method: 'DELETE' });
  },
  async updateClassSection(id: number, input: Partial<{
    className: string;
    section: string;
    academicYearId: number;
    capacity: number;
    roomNumber?: string;
    classTeacherId?: number;
    isActive: boolean;
  }>): Promise<ClassSection> {
    return mdSend<ClassSection>(`/class-sections/${id}`, 'PUT', input);
  },

  // ── Class-section co-teachers ────────────────────────────────────────────
  async listClassSectionCoTeachers(): Promise<{ classSectionId: number; staffId: number }[]> {
    return mdGet<{ classSectionId: number; staffId: number }[]>('/class-sections/co-teachers');
  },
  async setClassSectionCoTeacher(classSectionId: number, staffId: number | null): Promise<{ classSectionId: number; staffId: number }[]> {
    return mdSend<{ classSectionId: number; staffId: number }[]>(`/class-sections/${classSectionId}/co-teacher`, 'PUT', { staffId });
  },

  // ── Subject-teacher assignments ─────────────────────────────────────────
  async listSubjectTeacherAssignments(): Promise<{ subjectId: number; staffId: number }[]> {
    return mdGet<{ subjectId: number; staffId: number }[]>('/subjects/teacher-assignments');
  },
  async setSubjectTeachers(subjectId: number, staffIds: number[]): Promise<{ subjectId: number; staffId: number }[]> {
    return mdSend<{ subjectId: number; staffId: number }[]>(`/subjects/${subjectId}/teacher-assignments`, 'PUT', { staffIds });
  },

  // ── Recruitment / staff applications (admission-service) ────────────────
  async createRecruitmentApplication(input: {
    position: string;
    department: string;
    applicantName: string;
    email: string;
    phone: string;
    experienceYears: number;
    qualification: string;
  }): Promise<RecruitmentApplication> {
    return envelope<RecruitmentApplication>(
      await fetch(`${admission}/api/tenants/${tenant}/recruitment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    );
  },
  async updateRecruitmentStatus(
    id: number,
    input: { status: RecruitmentStatus; category?: string; joiningDate?: string; basicSalary?: number; paymentMode?: string; address?: string },
  ): Promise<RecruitmentApplication> {
    return envelope<RecruitmentApplication>(
      await fetch(`${admission}/api/tenants/${tenant}/recruitment/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
    );
  },
  /** Drives a fresh NEW application through the happy-path pipeline to OFFER_SENT — the only status "Hire" is enabled from. */
  async advanceRecruitmentToOfferSent(id: number): Promise<RecruitmentApplication> {
    let last: RecruitmentApplication | undefined;
    for (const status of ['SCREENING', 'INTERVIEW_SCHEDULED', 'SELECTED', 'OFFER_SENT'] as const) {
      last = await api.updateRecruitmentStatus(id, { status });
    }
    return last!;
  },
  /** Full pipeline to a real JOINED teacher (= a Teacher entry, since a JOINED application IS the employee record). */
  async createAndJoinTeacher(applicantName: string): Promise<RecruitmentApplication> {
    const application = await api.createRecruitmentApplication({
      position: 'Teacher',
      department: 'Academic',
      applicantName,
      email: `${applicantName.toLowerCase().replace(/\s+/g, '.')}.${Date.now()}@example.com`,
      phone: '9000000000',
      experienceYears: 1,
      qualification: 'B.Ed',
    });
    await api.advanceRecruitmentToOfferSent(application.id);
    return api.updateRecruitmentStatus(application.id, {
      status: 'JOINED',
      category: 'TEACHER',
      joiningDate: api.todayIso(),
      basicSalary: 30000,
      paymentMode: 'BANK_TRANSFER',
    });
  },

  // ── Timetable ────────────────────────────────────────────────────────────
  async listTimetableSlots(classSectionId: number): Promise<TimetableSlot[]> {
    return mdGet<TimetableSlot[]>(`/timetable/slots?classSectionId=${classSectionId}`);
  },
  async upsertTimetableSlot(input: {
    classSectionId: number;
    day: string;
    periodId: number;
    subjectId: number;
    staffId?: number;
    roomId?: number;
  }): Promise<TimetableSlot> {
    return mdSend<TimetableSlot>('/timetable/slots', 'POST', input);
  },
  async clearClassTimetable(classSectionId: number): Promise<void> {
    await fetch(`${md}/api/tenants/${tenant}/timetable/slots?classSectionId=${classSectionId}`, { method: 'DELETE' });
  },

  // ── Chapter coverage (also needs a syllabus unit to hang the entry off) ────
  async ensureSyllabusUnit(subjectId: number, title: string): Promise<SyllabusUnit> {
    const existing = (await mdGet<SyllabusUnit[]>(`/subjects/syllabus-units?subjectId=${subjectId}`)).find(
      (u) => u.title === title,
    );
    if (existing) return existing;
    return mdSend<SyllabusUnit>('/subjects/syllabus-units', 'POST', {
      subjectId,
      order: 1,
      title,
      periodsAllocated: 4,
      status: 'NOT_STARTED',
    });
  },
  async listChapterCoverage(classSectionId: number): Promise<ChapterCoverageEntry[]> {
    return mdGet<ChapterCoverageEntry[]>(`/subjects/chapter-coverage?classSectionId=${classSectionId}`);
  },
  async deleteChapterCoverageEntry(id: number): Promise<void> {
    await fetch(`${md}/api/tenants/${tenant}/subjects/chapter-coverage/${id}`, { method: 'DELETE' });
  },

  // ── Attendance ───────────────────────────────────────────────────────────
  async listAttendanceStatusTypes(): Promise<AttendanceStatusType[]> {
    return mdGet<AttendanceStatusType[]>('/attendance/status-types');
  },
  async deleteAttendanceStatusType(id: string): Promise<void> {
    await fetch(`${md}/api/tenants/${tenant}/attendance/status-types/${id}`, { method: 'DELETE' });
  },
  async searchAttendanceRecords(params: { classSectionId?: number; fromDate?: string; toDate?: string }): Promise<AttendanceRecord[]> {
    const qs = new URLSearchParams(params as Record<string, string>).toString();
    return studentGet<AttendanceRecord[]>(`/attendance/records?${qs}`);
  },
  async bulkUpsertAttendance(
    records: { studentId: number; classSectionId: number; date: string; statusTypeId: string; reason?: string }[],
  ): Promise<AttendanceRecord[]> {
    return studentSend<AttendanceRecord[]>('/attendance/records/bulk-upsert', 'POST', records);
  },

  /**
   * Local calendar date — not `toISOString()`, which is UTC and rolls back a day for the first
   * few hours of the local day in any timezone ahead of UTC (e.g. IST). The backend rejects
   * attendance writes for any date but its own "today", so this must match the same local
   * calendar day a human (and the admin app) would call today.
   */
  todayIso(): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  },
};
