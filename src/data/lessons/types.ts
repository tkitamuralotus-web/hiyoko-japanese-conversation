export type LessonGrammar = {
  id: string;
  pattern: string;
  description: string;
  examples: string[];
};

export type LessonChoice = {
  label: string;
  reply: string;
  mood: "praise" | "thinking";
};

export type LessonQuestion = {
  id: string;
  question: string;
  choices: LessonChoice[];
};

export type Lesson = {
  id: string;
  title: string;
  grammar: LessonGrammar[];
  questions: LessonQuestion[];
};

export type LessonId =
  | "lesson1"
  | "lesson2"
  | "lesson3"
  | "lesson4"
  | "lesson5"
  | "lesson6"
  | "lesson7"
  | "lesson8"
  | "lesson9"
  | "lesson10";
