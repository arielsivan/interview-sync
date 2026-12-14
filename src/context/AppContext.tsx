import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  getDoc,
  query,
  orderBy,
  writeBatch,
  FirestoreError,
} from "firebase/firestore";
import { auth, db } from "../config/firebase";
import {
  Assignment,
  Coordinator,
  ExamRequest,
  NoteCategory,
  Rabbi,
  TeamNote,
  WeekDelegation,
  Yeshiva,
} from "../types";
import { formatFullHebrewDate } from "../utils/hebrewDate";

interface AppContextValue {
  currentUser: Coordinator;
  coordinators: Coordinator[];
  rabbis: Rabbi[];
  yeshivot: Yeshiva[];
  examRequests: ExamRequest[];
  assignments: Assignment[];
  notes: TeamNote[];
  weekDelegations: WeekDelegation[];
  loading: boolean;
  firestoreError: string | null;
  updateMyName: (name: string) => Promise<void>;
  upsertRabbi: (rabbi: Omit<Rabbi, "id"> & { id?: string }) => Promise<void>;
  deleteRabbi: (rabbiId: string) => Promise<void>;
  upsertYeshiva: (data: {
    id?: string;
    name: string;
    coordinatorName: string;
    coordinatorPhone?: string;
    targetStudents?: number;
  }) => Promise<void>;
  deleteYeshiva: (yeshivaId: string) => Promise<void>;
  addExamRequest: (params: {
    yeshivaId: string;
    studentsCount: number;
    selectedDaysISO: string[];
    hebrewDaysSummary: string;
  }) => Promise<void>;
  deleteExamRequest: (requestId: string) => Promise<void>;
  addAssignment: (
    data: Omit<Assignment, "id" | "coordinatorId" | "createdAt">,
  ) => Promise<{ ok: boolean; error?: string }>;
  updateAssignment: (
    id: string,
    data: Omit<Assignment, "id" | "coordinatorId" | "createdAt">,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteAssignment: (id: string) => Promise<void>;
  sendNote: (
    text: string,
    category?: Exclude<NoteCategory, "all">,
  ) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;
  delegateResponsibility: (params: {
    type: "yeshiva" | "week";
    targetCoordinatorId: string;
    yeshivaId?: string;
    weekStartISO?: string;
    weekLabel?: string;
  }) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<Coordinator>({
    id: "",
    name: "אחראי",
  });
  const [coordinators, setCoordinators] = useState<Coordinator[]>([]);
  const [rabbis, setRabbis] = useState<Rabbi[]>([]);
  const [yeshivot, setYeshivot] = useState<Yeshiva[]>([]);
  const [examRequests, setExamRequests] = useState<ExamRequest[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [notes, setNotes] = useState<TeamNote[]>([]);
  const [weekDelegations, setWeekDelegations] = useState<WeekDelegation[]>([]);
  const [loading, setLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const clearListeners = () => {
      unsubs.forEach((fn) => fn());
      unsubs = [];
    };

    const handleSnapshotError = (source: string) => (err: FirestoreError) => {
      console.warn(`[Firestore ${source}]:`, err.code, err.message);
      if (err.code === "permission-denied") {
        setFirestoreError(
          "אין הרשאת גישה ל-Firestore. יש לעדכן את חוקי האבטחה (Firestore Rules) ב-Firebase Console.",
        );
      } else {
        setFirestoreError("שגיאת תקשורת מול Firestore.");
      }
      setLoading(false);
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      clearListeners();

      if (!fbUser) {
        setCurrentUser({ id: "", name: "אחראי" });
        setCoordinators([]);
        setRabbis([]);
        setYeshivot([]);
        setExamRequests([]);
        setAssignments([]);
        setNotes([]);
        setWeekDelegations([]);
        setFirestoreError(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setFirestoreError(null);

      const userDocRef = doc(db, "coordinators", fbUser.uid);
      try {
        const snap = await getDoc(userDocRef);
        if (
          snap.exists() &&
          typeof snap.data()?.name === "string" &&
          snap.data().name.trim()
        ) {
          const cleanName = snap.data().name.trim();
          setCurrentUser({ id: fbUser.uid, name: cleanName });
        } else {
          const fallbackName =
            fbUser.displayName && !fbUser.displayName.includes("@")
              ? fbUser.displayName.trim()
              : "אחראי";
          await setDoc(
            userDocRef,
            { name: fallbackName, updatedAt: Date.now() },
            { merge: true },
          );
          setCurrentUser({ id: fbUser.uid, name: fallbackName });
        }
      } catch (err) {
        console.warn("Failed to load coordinator profile:", err);
        setCurrentUser({ id: fbUser.uid, name: "אחראי" });
      }

      const unsubYeshivot = onSnapshot(
        query(collection(db, "yeshivot"), orderBy("createdAt", "desc")),
        (snap) => {
          setFirestoreError(null);
          setYeshivot(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Yeshiva, "id">),
            })),
          );
          setLoading(false);
        },
        handleSnapshotError("yeshivot"),
      );

      const unsubRequests = onSnapshot(
        query(collection(db, "examRequests"), orderBy("createdAt", "desc")),
        (snap) => {
          setFirestoreError(null);
          setExamRequests(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ExamRequest, "id">),
            })),
          );
        },
        handleSnapshotError("examRequests"),
      );

      const unsubAssignments = onSnapshot(
        query(collection(db, "assignments"), orderBy("createdAt", "asc")),
        (snap) => {
          setFirestoreError(null);
          setAssignments(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Assignment, "id">),
            })),
          );
        },
        handleSnapshotError("assignments"),
      );

      const unsubNotes = onSnapshot(
        query(collection(db, "notes"), orderBy("createdAt", "asc")),
        (snap) => {
          setFirestoreError(null);
          setNotes(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TeamNote, "id">),
            })),
          );
        },
        handleSnapshotError("notes"),
      );

      const unsubDelegations = onSnapshot(
        collection(db, "weekDelegations"),
        (snap) => {
          setFirestoreError(null);
          setWeekDelegations(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<WeekDelegation, "id">),
            })),
          );
        },
        handleSnapshotError("weekDelegations"),
      );

      const unsubRabbis = onSnapshot(
        collection(db, "rabbis"),
        (snap) => {
          setFirestoreError(null);
          setRabbis(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Rabbi, "id">),
            })),
          );
        },
        handleSnapshotError("rabbis"),
      );

      const unsubCoords = onSnapshot(
        collection(db, "coordinators"),
        (snap) => {
          setFirestoreError(null);
          const list: Coordinator[] = snap.docs
            .map((d) => {
              const rawName =
                typeof d.data()?.name === "string" ? d.data().name.trim() : "";
              const safeName =
                rawName && !rawName.includes("@") ? rawName : "אחראי";
              return {
                id: d.id,
                name: safeName,
              };
            })
            .filter((c) => Boolean(c.id));

          setCoordinators(list);
          setCurrentUser((prev) => {
            const matched = list.find((item) => item.id === prev.id);
            return matched ? matched : prev;
          });
        },
        handleSnapshotError("coordinators"),
      );

      unsubs = [
        unsubYeshivot,
        unsubRequests,
        unsubAssignments,
        unsubNotes,
        unsubDelegations,
        unsubRabbis,
        unsubCoords,
      ];
    });

    return () => {
      clearListeners();
      unsubAuth();
    };
  }, []);

  const getNowHebrewMeta = () => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(
      now.getMinutes(),
    ).padStart(2, "0")}`;
    return {
      hebrewDateStr: formatFullHebrewDate(now),
      timeStr,
      createdAt: Date.now(),
    };
  };

  const updateMyName = async (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed.includes("@") || !currentUser.id) return;
    await setDoc(
      doc(db, "coordinators", currentUser.id),
      { name: trimmed, updatedAt: Date.now() },
      { merge: true },
    );
    setCurrentUser((prev) => ({ ...prev, name: trimmed }));
  };

  const sendNote = async (
    text: string,
    category: Exclude<NoteCategory, "all"> = "regular",
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    await addDoc(collection(db, "notes"), {
      text: trimmed,
      category,
      authorId: currentUser.id || "unknown",
      authorName: currentUser.name || "אחראי",
      ...getNowHebrewMeta(),
    });
  };

  const deleteNote = async (noteId: string) => {
    const target = notes.find((n) => n.id === noteId);
    if (!target || target.authorId !== currentUser.id) return;
    await deleteDoc(doc(db, "notes", noteId));
  };

  const upsertRabbi = async (rabbi: Omit<Rabbi, "id"> & { id?: string }) => {
    const cleanName = rabbi.name.trim();
    if (!cleanName) return;

    const payload = {
      name: cleanName,
      availabilityNotes: rabbi.availabilityNotes.trim(),
      priority: Number.isFinite(rabbi.priority) ? rabbi.priority : 1,
      active: rabbi.active ?? true,
    };

    if (rabbi.id) {
      await updateDoc(doc(db, "rabbis", rabbi.id), payload);
    } else {
      await addDoc(collection(db, "rabbis"), payload);
    }
  };

  const deleteRabbi = async (rabbiId: string) => {
    if (!rabbiId) return;
    await deleteDoc(doc(db, "rabbis", rabbiId));
  };

  const upsertYeshiva = async (data: {
    id?: string;
    name: string;
    coordinatorName: string;
    coordinatorPhone?: string;
    targetStudents?: number;
  }) => {
    const cleanName = data.name.trim();
    const cleanCoordName = data.coordinatorName.trim();
    const cleanPhone = data.coordinatorPhone?.trim() || "";
    if (!cleanName) return;

    if (data.id) {
      await updateDoc(doc(db, "yeshivot", data.id), {
        name: cleanName,
        coordinatorName: cleanCoordName || "אין",
        coordinatorPhone: cleanPhone,
      });
      await sendNote(
        `${currentUser.name} עדכן את פרטי ישיבת "${cleanName}" (אחראי: ${cleanCoordName || "—"}).`,
        "yeshiva_update",
      );
    } else {
      await addDoc(collection(db, "yeshivot"), {
        name: cleanName,
        coordinatorName: cleanCoordName || "אין",
        coordinatorPhone: cleanPhone,
        coordinatorId: "",
        createdAt: Date.now(),
      });
      await sendNote(
        `${currentUser.name} הוסיף את ישיבת "${cleanName}" (אחראי בישיבה: ${cleanCoordName || "—"}).`,
        "yeshiva_update",
      );
    }
  };

  const deleteYeshiva = async (yeshivaId: string) => {
    if (!yeshivaId) return;
    await deleteDoc(doc(db, "yeshivot", yeshivaId));
  };

  const addExamRequest = async (params: {
    yeshivaId: string;
    studentsCount: number;
    selectedDaysISO: string[];
    hebrewDaysSummary: string;
  }) => {
    const yeshiva = yeshivot.find((y) => y.id === params.yeshivaId);
    if (
      !yeshiva ||
      params.studentsCount <= 0 ||
      params.selectedDaysISO.length === 0
    ) {
      return;
    }

    await addDoc(collection(db, "examRequests"), {
      yeshivaId: yeshiva.id,
      yeshivaName: yeshiva.name,
      studentsCount: params.studentsCount,
      selectedDaysISO: params.selectedDaysISO,
      hebrewDaysSummary: params.hebrewDaysSummary,
      coordinatorId: currentUser.id,
      createdAt: Date.now(),
    });

    await updateDoc(doc(db, "yeshivot", yeshiva.id), {
      targetStudents: params.studentsCount,
    });

    await sendNote(
      `${currentUser.name} רשם בקשה עבור "${yeshiva.name}": ${params.studentsCount} תלמידים למשך ${params.selectedDaysISO.length} ימים (${params.hebrewDaysSummary}).`,
      "yeshiva_update",
    );
  };

  const deleteExamRequest = async (requestId: string) => {
    if (!requestId) return;
    await deleteDoc(doc(db, "examRequests", requestId));
  };

  const addAssignment = async (
    data: Omit<Assignment, "id" | "coordinatorId" | "createdAt">,
  ) => {
    const conflict = assignments.find(
      (a) =>
        a.rabbiId === data.rabbiId &&
        a.dateISO === data.dateISO &&
        a.timeSlot.trim() === data.timeSlot.trim(),
    );

    if (conflict) {
      return {
        ok: false,
        error: `התנגשות בשיבוץ! הרב ${data.rabbiName} כבר משובץ בתאריך ${data.hebrewDateStr} בשעה ${data.timeSlot} (${conflict.yeshivaName}).`,
      };
    }

    await addDoc(collection(db, "assignments"), {
      ...data,
      coordinatorId: currentUser.id,
      createdAt: Date.now(),
    });

    await sendNote(
      `${currentUser.name} שיבץ את הרב ${data.rabbiName} לישיבת "${data.yeshivaName}" (${data.studentsCount} תלמידים) בתאריך ${data.hebrewDateStr} בשעה ${data.timeSlot}.`,
      "yeshiva_update",
    );

    return { ok: true };
  };

  const updateAssignment = async (
    id: string,
    data: Omit<Assignment, "id" | "coordinatorId" | "createdAt">,
  ) => {
    // בודקים התנגשות מול כל שיבוץ אחר (לא מול השיבוץ שעורכים)
    const conflict = assignments.find(
      (a) =>
        a.id !== id &&
        a.rabbiId === data.rabbiId &&
        a.dateISO === data.dateISO &&
        a.timeSlot.trim() === data.timeSlot.trim(),
    );

    if (conflict) {
      return {
        ok: false,
        error: `התנגשות בשיבוץ! הרב ${data.rabbiName} כבר משובץ בתאריך ${data.hebrewDateStr} בשעה ${data.timeSlot} (${conflict.yeshivaName}).`,
      };
    }

    await updateDoc(doc(db, "assignments", id), { ...data });

    await sendNote(
      `${currentUser.name} עדכן את השיבוץ של הרב ${data.rabbiName} לישיבת "${data.yeshivaName}" (${data.studentsCount} תלמידים) בתאריך ${data.hebrewDateStr} בשעה ${data.timeSlot}.`,
      "yeshiva_update",
    );

    return { ok: true };
  };

  const deleteAssignment = async (id: string) => {
    await deleteDoc(doc(db, "assignments", id));
  };

  const delegateResponsibility = async ({
    type,
    targetCoordinatorId,
    yeshivaId,
    weekStartISO,
    weekLabel,
  }: {
    type: "yeshiva" | "week";
    targetCoordinatorId: string;
    yeshivaId?: string;
    weekStartISO?: string;
    weekLabel?: string;
  }) => {
    const targetCoord = coordinators.find((c) => c.id === targetCoordinatorId);
    if (!targetCoord) return;

    if (type === "yeshiva" && yeshivaId) {
      const targetYeshiva = yeshivot.find((y) => y.id === yeshivaId);
      if (!targetYeshiva) return;

      const batch = writeBatch(db);
      batch.update(doc(db, "yeshivot", yeshivaId), {
        coordinatorId: targetCoordinatorId,
      });

      assignments
        .filter((a) => a.yeshivaId === yeshivaId)
        .forEach((a) => {
          batch.update(doc(db, "assignments", a.id), {
            coordinatorId: targetCoordinatorId,
          });
        });

      await batch.commit();

      await sendNote(
        `האצלת אחריות: ${currentUser.name} העביר את האחריות על ישיבת "${targetYeshiva.name}" לידי ${targetCoord.name}.`,
        "delegation",
      );
    } else if (type === "week" && weekStartISO && weekLabel) {
      await addDoc(collection(db, "weekDelegations"), {
        weekStartISO,
        weekLabel,
        fromCoordinatorId: currentUser.id,
        toCoordinatorId: targetCoordinatorId,
        createdAt: Date.now(),
      });

      await sendNote(
        `האצלת אחריות שבועית: ${currentUser.name} העביר את האחריות לשבוע (${weekLabel}) לידי ${targetCoord.name}.`,
        "delegation",
      );
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    const cleanEmail = email.trim();
    await signInWithEmailAndPassword(auth, cleanEmail, password);
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    displayName: string,
  ) => {
    const cleanEmail = email.trim();
    const cleanName =
      displayName.trim() && !displayName.includes("@")
        ? displayName.trim()
        : "אחראי";

    const cred = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      password,
    );
    await setDoc(
      doc(db, "coordinators", cred.user.uid),
      { name: cleanName, updatedAt: Date.now() },
      { merge: true },
    );
    setCurrentUser({ id: cred.user.uid, name: cleanName });
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        coordinators,
        rabbis,
        yeshivot,
        examRequests,
        assignments,
        notes,
        weekDelegations,
        loading,
        firestoreError,
        updateMyName,
        upsertRabbi,
        deleteRabbi,
        upsertYeshiva,
        deleteYeshiva,
        addExamRequest,
        deleteExamRequest,
        addAssignment,
        updateAssignment,
        deleteAssignment,
        sendNote,
        deleteNote,
        delegateResponsibility,
        loginWithEmail,
        registerWithEmail,
        signOutUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
};
