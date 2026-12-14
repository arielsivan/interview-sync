export type NoteCategory =
  | 'all'
  | 'delegation'
  | 'rabbi_call'
  | 'yeshiva_update'
  | 'regular';

export interface Rabbi {
  id: string;
  name: string;              // שם ללא קידומת, למשל: "ישראל ישראלי"
  availabilityNotes: string; // הערות על הזמינות שלו
  priority: number;          // עדיפות (למשל 1 גבוה, 2 בינוני, 3 נמוך)
  active: boolean;
}

export interface Coordinator {
  id: string;
  name: string;
}

export interface Yeshiva {
  id: string;
  name: string;
  coordinatorName: string;   // שם אחראי על הישיבה
  coordinatorPhone?: string; // אופציונלי: מספר טלפון
  coordinatorId: string;     // משמש למעקב/האצלה
  targetStudents: number;
  createdAt: number;
}

export interface ExamRequest {
  id: string;
  yeshivaId: string;
  yeshivaName: string;
  studentsCount: number;
  selectedDaysISO: string[];   // הימים שלכמה ימים התלמידים נמצאים
  hebrewDaysSummary: string; // סיכום ימים בלוח העברי
  coordinatorId: string;
  createdAt: number;
}

export interface Assignment {
  id: string;
  rabbiId: string;
  rabbiName: string;
  yeshivaId: string;
  yeshivaName: string;
  dateISO: string;
  hebrewDateStr: string;
  timeSlot: string;
  studentsCount: number;
  coordinatorId: string;
  createdAt: number;
}

export interface TeamNote {
  id: string;
  text: string;
  category: Exclude<NoteCategory, 'all'>;
  authorId: string;
  authorName: string;
  hebrewDateStr: string;
  timeStr: string;
  createdAt: number;
}

export interface WeekDelegation {
  id: string;
  weekStartISO: string;
  weekLabel: string;
  fromCoordinatorId: string;
  toCoordinatorId: string;
  createdAt: number;
}