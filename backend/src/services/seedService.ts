import {
  CLASS_LEVELS,
  SUBJECTS_CLASSES_11_TO_12,
  SUBJECTS_CLASSES_1_TO_10,
} from "@vidya-sarthi/shared";
import { AcademicClassModel, SubjectModel } from "../models";

const SUBJECT_CODES: Record<string, string> = {
  Mathematics: "MATH",
  Science: "SCI",
  English: "ENG",
  "Social Studies": "SST",
  Bengali: "BEN",
  Hindi: "HIN",
  Physics: "PHY",
  Chemistry: "CHEM",
  Biology: "BIO",
};

export async function seedAcademicCatalog(): Promise<{ classes: number; subjects: number }> {
  const lowerClasses = CLASS_LEVELS.filter((c) => c <= 10);
  const higherClasses = CLASS_LEVELS.filter((c) => c >= 11);

  const subjectMap = new Map<string, Set<number>>();
  for (const subj of SUBJECTS_CLASSES_1_TO_10) {
    subjectMap.set(subj, new Set(lowerClasses));
  }
  for (const subj of SUBJECTS_CLASSES_11_TO_12) {
    const existing = subjectMap.get(subj) ?? new Set<number>();
    for (const c of higherClasses) existing.add(c);
    subjectMap.set(subj, existing);
  }

  for (const [name, levels] of subjectMap.entries()) {
    const code = SUBJECT_CODES[name] ?? name.toUpperCase().replace(/\s+/g, "_");
    await SubjectModel.findOneAndUpdate(
      { code },
      {
        $set: {
          name,
          code,
          classLevels: Array.from(levels).sort((a, b) => a - b),
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  for (const level of CLASS_LEVELS) {
    const isHigher = level >= 11;
    const subjectNames = isHigher ? SUBJECTS_CLASSES_11_TO_12 : SUBJECTS_CLASSES_1_TO_10;
    const defaultSubjectCodes = subjectNames.map(
      (s) => SUBJECT_CODES[s] ?? s.toUpperCase().replace(/\s+/g, "_")
    );

    await AcademicClassModel.findOneAndUpdate(
      { level },
      {
        $set: {
          level,
          label: `Class ${level}`,
          stream: isHigher ? "HIGHER_SECONDARY" : "PRIMARY_SECONDARY",
          defaultSubjectCodes,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }

  return {
    classes: await AcademicClassModel.countDocuments({ isActive: true }),
    subjects: await SubjectModel.countDocuments({ isActive: true }),
  };
}
