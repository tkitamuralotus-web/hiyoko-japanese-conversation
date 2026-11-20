import lesson1Data from "./lesson1.json";
import lesson2Data from "./lesson2.json";
import lesson3Data from "./lesson3.json";
import lesson4Data from "./lesson4.json";
import lesson5Data from "./lesson5.json";
import lesson6Data from "./lesson6.json";
import lesson7Data from "./lesson7.json";
import lesson8Data from "./lesson8.json";
import lesson9Data from "./lesson9.json";
import lesson10Data from "./lesson10.json";
import type { Lesson, LessonChoice, LessonId } from "./types";

function parseMood(mood: string, context: string): LessonChoice["mood"] {
  if (mood === "praise" || mood === "thinking") return mood;
  throw new Error(`Invalid mood "${mood}" in ${context}.`);
}

function parseLesson(data: typeof lesson1Data): Lesson {
  const questions = data.questions.map((question) => ({
    ...question,
    choices: question.choices.map((choice) => ({
      ...choice,
      mood: parseMood(choice.mood, `${data.id}/${question.id}`),
    })),
  }));

  return { ...data, questions };
}

export const lessons = {
  lesson1: parseLesson(lesson1Data),
  lesson2: parseLesson(lesson2Data),
  lesson3: parseLesson(lesson3Data),
  lesson4: parseLesson(lesson4Data),
  lesson5: parseLesson(lesson5Data),
  lesson6: parseLesson(lesson6Data),
  lesson7: parseLesson(lesson7Data),
  lesson8: parseLesson(lesson8Data),
  lesson9: parseLesson(lesson9Data),
  lesson10: parseLesson(lesson10Data),
} satisfies Record<LessonId, Lesson>;

export type { Lesson, LessonChoice, LessonGrammar, LessonQuestion } from "./types";
