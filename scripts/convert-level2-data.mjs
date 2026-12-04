import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFilePath);
const projectRoot = path.resolve(currentDirectory, "..");

const level2Directory = path.join(
  projectRoot,
  "src",
  "data",
  "level2",
);

const workbookPath = path.join(
  level2Directory,
  "みんなの日本語 第11～20課.xlsx",
);

const grammarOutputPath = path.join(
  level2Directory,
  "grammar.json",
);

const vocabularyOutputPath = path.join(
  level2Directory,
  "vocabulary.json",
);

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/\u00a0/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function parseLessonNumber(value) {
  const text = normalizeText(value);

  if (!text) {
    return null;
  }

  const match = text.match(/(\d{1,2})\s*課?/u);

  if (!match) {
    return null;
  }

  const lesson = Number(match[1]);

  if (
    !Number.isInteger(lesson) ||
    lesson < 11 ||
    lesson > 20
  ) {
    return null;
  }

  return lesson;
}

function readRows(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];

  if (!sheet) {
    throw new Error(
      `Excelに「${sheetName}」シートがありません。`,
    );
  }

  return XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
}

function convertGrammar(rows) {
  const lessons = new Map();

  let currentLesson = null;
  let currentObjective = "";

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];

    const lessonCell = normalizeText(row[0]);
    const objectiveCell = normalizeText(row[1]);
    const patternCell = normalizeText(row[3]);

    const parsedLesson = parseLessonNumber(lessonCell);

    if (parsedLesson !== null) {
      currentLesson = parsedLesson;

      if (!lessons.has(currentLesson)) {
        lessons.set(currentLesson, {
          lesson: currentLesson,
          objective: "",
          grammar: [],
        });
      }
    }

    if (objectiveCell) {
      currentObjective = objectiveCell;

      if (currentLesson !== null) {
        lessons.get(currentLesson).objective =
          currentObjective;
      }
    }

    if (
      currentLesson !== null &&
      patternCell
    ) {
      const lessonData = lessons.get(currentLesson);

      const alreadyExists = lessonData.grammar.some(
        (item) => item.pattern === patternCell,
      );

      if (!alreadyExists) {
        lessonData.grammar.push({
          pattern: patternCell,
        });
      }
    }
  }

  return {
    level: 2,
    range: {
      fromLesson: 11,
      toLesson: 20,
    },
    lessons: Array.from(lessons.values())
      .filter(
        (lesson) =>
          lesson.lesson >= 11 &&
          lesson.lesson <= 20,
      )
      .sort((a, b) => a.lesson - b.lesson),
  };
}

function isLessonHeading(firstCell, secondCell) {
  const text = normalizeText(firstCell);

  return (
    parseLessonNumber(text) !== null &&
    normalizeText(secondCell) === "" &&
    /^\d{1,2}\s*課$/u.test(text)
  );
}

function convertVocabulary(rows) {
  const lessons = new Map();
  let currentLesson = null;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];

    const firstCell = normalizeText(row[0]);
    const secondCell = normalizeText(row[1]);

    if (isLessonHeading(firstCell, secondCell)) {
      currentLesson = parseLessonNumber(firstCell);

      if (
        currentLesson !== null &&
        !lessons.has(currentLesson)
      ) {
        lessons.set(currentLesson, {
          lesson: currentLesson,
          vocabulary: [],
        });
      }

      continue;
    }

    if (
      currentLesson === null ||
      !firstCell
    ) {
      continue;
    }

    const lessonData = lessons.get(currentLesson);

    const alreadyExists = lessonData.vocabulary.some(
      (item) =>
        item.word === firstCell &&
        item.note === secondCell,
    );

    if (!alreadyExists) {
      lessonData.vocabulary.push({
        word: firstCell,
        ...(secondCell
          ? { note: secondCell }
          : {}),
      });
    }
  }

  return {
    level: 2,
    range: {
      fromLesson: 11,
      toLesson: 20,
    },
    lessons: Array.from(lessons.values())
      .filter(
        (lesson) =>
          lesson.lesson >= 11 &&
          lesson.lesson <= 20,
      )
      .sort((a, b) => a.lesson - b.lesson),
  };
}

function validateGrammar(data) {
  const expectedLessons = Array.from(
    { length: 10 },
    (_, index) => index + 11,
  );

  for (const lesson of expectedLessons) {
    const lessonData = data.lessons.find(
      (item) => item.lesson === lesson,
    );

    if (!lessonData) {
      throw new Error(
        `文法データに第${lesson}課がありません。`,
      );
    }

    if (!lessonData.objective) {
      throw new Error(
        `文法データの第${lesson}課に学習目標がありません。`,
      );
    }

    if (lessonData.grammar.length === 0) {
      throw new Error(
        `文法データの第${lesson}課に文型がありません。`,
      );
    }
  }
}

function validateVocabulary(data) {
  const expectedLessons = Array.from(
    { length: 10 },
    (_, index) => index + 11,
  );

  for (const lesson of expectedLessons) {
    const lessonData = data.lessons.find(
      (item) => item.lesson === lesson,
    );

    if (!lessonData) {
      throw new Error(
        `語彙データに第${lesson}課がありません。`,
      );
    }

    if (lessonData.vocabulary.length === 0) {
      throw new Error(
        `語彙データの第${lesson}課に言葉がありません。`,
      );
    }
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(
    filePath,
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8",
  );
}

function main() {
  if (!fs.existsSync(workbookPath)) {
    throw new Error(
      `Excelファイルが見つかりません。\n${workbookPath}`,
    );
  }

  const workbookBuffer =
  fs.readFileSync(workbookPath);

const workbook = XLSX.read(workbookBuffer, {
  type: "buffer",
  cellDates: true,
});


  const grammarRows = readRows(workbook, "文法");
  const vocabularyRows = readRows(workbook, "言葉");

  const grammarData = convertGrammar(grammarRows);
  const vocabularyData =
    convertVocabulary(vocabularyRows);

  validateGrammar(grammarData);
  validateVocabulary(vocabularyData);

  writeJson(grammarOutputPath, grammarData);
  writeJson(
    vocabularyOutputPath,
    vocabularyData,
  );

  const grammarCount = grammarData.lessons.reduce(
    (total, lesson) =>
      total + lesson.grammar.length,
    0,
  );

  const vocabularyCount =
    vocabularyData.lessons.reduce(
      (total, lesson) =>
        total + lesson.vocabulary.length,
      0,
    );

  console.log("Level 2データの変換が完了しました。");
  console.log(
    `文法: ${grammarData.lessons.length}課、${grammarCount}文型`,
  );
  console.log(
    `語彙: ${vocabularyData.lessons.length}課、${vocabularyCount}件`,
  );
  console.log(`出力: ${grammarOutputPath}`);
  console.log(`出力: ${vocabularyOutputPath}`);
}

try {
  main();
} catch (error) {
  console.error(
    error instanceof Error
      ? error.message
      : error,
  );

  process.exitCode = 1;
}