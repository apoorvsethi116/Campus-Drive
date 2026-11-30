import { body, param } from "express-validator";

export const driveIdParam = [param("driveId").isMongoId().withMessage("Invalid drive id")];
export const planIdParam = [param("planId").isMongoId().withMessage("Invalid plan id")];

export const updateTaskValidator = [
  param("planId").isMongoId().withMessage("Invalid plan id"),
  param("taskId").isMongoId().withMessage("Invalid task id"),
  body("completed").isBoolean({ strict: true }).withMessage("completed must be true or false"),
];

export const startInterviewValidator = [
  body("driveId").isMongoId().withMessage("Choose a valid placement drive"),
  body("interviewType").isIn(["TECHNICAL", "HR", "MIXED"]).withMessage("Interview type must be TECHNICAL, HR or MIXED"),
  body("difficulty").isIn(["EASY", "MEDIUM", "HARD"]).withMessage("Difficulty must be EASY, MEDIUM or HARD"),
  body("totalQuestions").isInt({ min: 3, max: 10 }).withMessage("Number of questions must be between 3 and 10").toInt(),
];

export const sessionIdParam = [param("id").isMongoId().withMessage("Invalid interview id")];

export const answerValidator = [
  param("id").isMongoId().withMessage("Invalid interview id"),
  body("answer")
    .isString().withMessage("Answer must be text")
    .bail()
    .trim()
    .isLength({ min: 1, max: 4000 })
    .withMessage("Answer must be between 1 and 4000 characters"),
];
