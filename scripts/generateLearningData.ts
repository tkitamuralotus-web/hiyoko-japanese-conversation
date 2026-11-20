import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import mammoth from "mammoth";
import { shadowingSentences } from "../src/data/shadowingSentences";

const lessonNumbers = Array.from({ length: 10 }, (_, index) => index + 1);
const projectRoot = process.cwd();
const rawDirectory = path.join(projectRoot, "src", "data", "raw");
const generatedDirectory = path.join(projectRoot, "src", "data", "generated");
const excelFileName = "みんなの日本語 第1～10課.xlsx";
const wordFileName = "みんなの日本語 第1課〜第10課 質問集.docx";

type GrammarEntry = {
  id: string;
  pattern: string;
  sourceRow: number;
};

type VocabularyEntry = {
  word: string;
  notation?: string;
  sourceRow: number;
};

type QuestionEntry = {
  id: string;
  text: string;
  sourceLine: number;
};

function cellText(cell: ExcelJS.Cell): string {
  if (cell.isMerged && cell.master.address !== cell.address) return "";
  if (cell.isMerged && cell.master.value === null) return "";
  if (cell.value === null || cell.value === undefined) return "";
  return cell.text.trim();
}

function parseLessonNumber(value: string): number | undefined {
  const match = value.normalize("NFKC").match(/^\s*(?:第\s*)?(\d{1,2})\s*課?\s*$/);
  if (!match) return undefined;

  const lesson = Number(match[1]);
  return lessonNumbers.includes(lesson) ? lesson : undefined;
}

async function ensureSourceFile(filePath: string): Promise<void> {
  let fileInfo: Awaited<ReturnType<typeof stat>>;
  try {
    fileInfo = await stat(filePath);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      throw new Error(
        `教材ファイルが見つかりません: ${filePath}\n` +
          "指定されたファイルを src/data/raw に配置してください。",
        { cause: error },
      );
    }
    throw error;
  }
  if (!fileInfo.isFile()) throw new Error(`教材ファイルではありません: ${filePath}`);
}

function createLessonMap<T>(createValue: (lesson: number) => T): Map<number, T> {
  return new Map(lessonNumbers.map((lesson) => [lesson, createValue(lesson)]));
}

function assertLessonsPresent<T>(
  label: string,
  values: Map<number, T[]>,
): void {
  const missing = lessonNumbers.filter((lesson) => values.get(lesson)?.length === 0);
  if (missing.length > 0) {
    throw new Error(`${label}が見つからない課があります: ${missing.join(", ")}`);
  }
}

function validateShadowingSentences(
  grammarByLesson: Map<number, GrammarEntry[]>,
  vocabularyByLesson: Map<number, VocabularyEntry[]>,
): void {
  if (shadowingSentences.length < 50 || shadowingSentences.length > 100) {
    throw new Error("シャドウイング文は50〜100文の範囲で用意してください。");
  }

  const grammarIds = new Set(
    [...grammarByLesson.values()].flatMap((entries) =>
      entries.map((entry) => entry.id),
    ),
  );
  const vocabularyWords = new Set(
    [...vocabularyByLesson.values()].flatMap((entries) =>
      entries.map((entry) => entry.word),
    ),
  );

  for (const sentence of shadowingSentences) {
    if (!lessonNumbers.includes(sentence.lesson)) {
      throw new Error(`無効な課番号です: ${sentence.id}`);
    }
    if (Array.from(sentence.text).length > 40) {
      throw new Error(`シャドウイング文が長すぎます: ${sentence.id}`);
    }

    const normalizedText = sentence.text.normalize("NFKC").replace(/\s/g, "");
    for (const word of sentence.vocabulary) {
      if (!vocabularyWords.has(word)) {
        throw new Error(`教材にない語彙 "${word}" を参照しています: ${sentence.id}`);
      }

      let normalizedWord = word.normalize("NFKC").replace(/\s/g, "");
      normalizedWord = normalizedWord.replace(/^[~～]/, "").replace(/N$/, "");
      const appearsInText =
        normalizedText.includes(normalizedWord) ||
        (normalizedWord.endsWith("ます") &&
          normalizedText.includes(normalizedWord.slice(0, -2)));
      if (!appearsInText) {
        throw new Error(`文に含まれない語彙 "${word}" があります: ${sentence.id}`);
      }
    }

    if (
      sentence.grammarIds.length === 0 ||
      sentence.grammarIds.some((id) => !grammarIds.has(id))
    ) {
      throw new Error(`教材にない文法を参照しています: ${sentence.id}`);
    }
  }
}

async function writeJson(fileName: string, value: unknown): Promise<void> {
  const outputPath = path.join(generatedDirectory, fileName);
  await writeFile(outputPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function main(): Promise<void> {
  const excelPath = path.join(rawDirectory, excelFileName);
  const wordPath = path.join(rawDirectory, wordFileName);
  await Promise.all([ensureSourceFile(excelPath), ensureSourceFile(wordPath)]);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(excelPath);
  const grammarSheet = workbook.getWorksheet("文法");
  const vocabularySheet = workbook.getWorksheet("言葉");
  if (!grammarSheet || !vocabularySheet) {
    throw new Error("Excelに「文法」または「言葉」シートがありません。");
  }

  const grammarByLesson = createLessonMap(() => [] as GrammarEntry[]);
  const objectiveByLesson = createLessonMap(() => "");
  let currentLesson: number | undefined;

  for (let rowNumber = 1; rowNumber <= grammarSheet.rowCount; rowNumber++) {
    const row = grammarSheet.getRow(rowNumber);
    currentLesson =
      parseLessonNumber(cellText(row.getCell(1))) ?? currentLesson;
    if (currentLesson === undefined) continue;

    const objective = cellText(row.getCell(2));
    if (objective) objectiveByLesson.set(currentLesson, objective);

    const pattern = cellText(row.getCell(4));
    if (pattern) {
      const grammar = grammarByLesson.get(currentLesson);
      if (!grammar) throw new Error(`文法データの第${currentLesson}課がありません。`);
      grammar.push({
        id: `lesson-${currentLesson}-grammar-${grammar.length + 1}`,
        pattern,
        sourceRow: rowNumber,
      });
    }
  }

  const vocabularyByLesson = createLessonMap(() => [] as VocabularyEntry[]);
  currentLesson = undefined;

  for (let rowNumber = 1; rowNumber <= vocabularySheet.rowCount; rowNumber++) {
    const row = vocabularySheet.getRow(rowNumber);
    const lessonMarker = parseLessonNumber(cellText(row.getCell(2)));
    if (lessonMarker !== undefined) {
      currentLesson = lessonMarker;
      continue;
    }
    if (currentLesson === undefined) continue;

    const word = cellText(row.getCell(2));
    const notation = cellText(row.getCell(4));
    if (!word && !notation) continue;

    vocabularyByLesson.get(currentLesson)?.push({
      word: word || notation,
      ...(notation && notation !== word ? { notation } : {}),
      sourceRow: rowNumber,
    });
  }

  const { value: wordText } = await mammoth.extractRawText({ path: wordPath });
  const questionsByLesson = createLessonMap(() => [] as QuestionEntry[]);
  currentLesson = undefined;

  wordText.split(/\r?\n/).forEach((line, index) => {
    const text = line.trim();
    if (!text) return;

    const heading = text.normalize("NFKC").match(/^第\s*(\d{1,2})\s*課$/);
    if (heading) {
      const lesson = Number(heading[1]);
      currentLesson = lessonNumbers.includes(lesson) ? lesson : undefined;
      return;
    }
    if (currentLesson === undefined) return;

    const questions = questionsByLesson.get(currentLesson);
    if (!questions) throw new Error(`質問データの第${currentLesson}課がありません。`);
    questions.push({
      id: `lesson-${currentLesson}-question-${questions.length + 1}`,
      text,
      sourceLine: index + 1,
    });
  });

  assertLessonsPresent("文法", grammarByLesson);
  assertLessonsPresent("語彙", vocabularyByLesson);
  assertLessonsPresent("質問", questionsByLesson);
  validateShadowingSentences(grammarByLesson, vocabularyByLesson);

  await mkdir(generatedDirectory, { recursive: true });
  const metadata = { level: 1, world: "Bird House" };
  await Promise.all([
    writeJson("grammar.json", {
      ...metadata,
      sourceFile: excelFileName,
      lessons: lessonNumbers.map((lesson) => ({
        lesson,
        title: `第${lesson}課`,
        objective: objectiveByLesson.get(lesson),
        grammar: grammarByLesson.get(lesson),
      })),
    }),
    writeJson("vocabulary.json", {
      ...metadata,
      sourceFile: excelFileName,
      lessons: lessonNumbers.map((lesson) => ({
        lesson,
        title: `第${lesson}課`,
        vocabulary: vocabularyByLesson.get(lesson),
      })),
    }),
    writeJson("questions.json", {
      ...metadata,
      sourceFile: wordFileName,
      lessons: lessonNumbers.map((lesson) => ({
        lesson,
        title: `第${lesson}課`,
        questions: questionsByLesson.get(lesson),
      })),
    }),
    writeJson("shadowing.json", {
      ...metadata,
      targetJlpt: "N5",
      sourceLessons: lessonNumbers,
      sentences: shadowingSentences,
    }),
  ]);

  console.log("Level1 Bird House の教材データを生成しました。");
  for (const lesson of lessonNumbers) {
    console.log(
      `第${lesson}課: 文法 ${grammarByLesson.get(lesson)?.length ?? 0}件 / ` +
        `語彙 ${vocabularyByLesson.get(lesson)?.length ?? 0}件 / ` +
        `質問 ${questionsByLesson.get(lesson)?.length ?? 0}件 / ` +
        `シャドウイング ${shadowingSentences.filter((sentence) => sentence.lesson === lesson).length}文`,
    );
  }
  console.log(`出力先: ${generatedDirectory}`);
}

main().catch((error: unknown) => {
  console.error("教材データの生成に失敗しました。", error);
  process.exitCode = 1;
});
