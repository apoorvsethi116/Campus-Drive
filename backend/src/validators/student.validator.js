import { body } from "express-validator";

/**
 * All fields optional here — this validates a PATCH (partial update),
 * not a full replacement. Only fields the student actually sends are
 * checked; anything omitted is left untouched by the controller.
 */
export const updateProfileValidator = [
  body("branch").optional().trim().notEmpty().withMessage("Branch cannot be empty"),

  body("currentCGPA")
    .optional()
    .isFloat({ min: 0, max: 10 })
    .withMessage("Current CGPA must be a number between 0 and 10"),

  body("activeBacklogs")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Active backlogs must be a non-negative whole number"),

  body("tenthPercentage")
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage("10th percentage must be a number between 0 and 100"),

  body("twelfthPercentage")
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage("12th percentage must be a number between 0 and 100"),

  body("phone")
    .optional()
    .matches(/^\d{10}$/)
    .withMessage("Phone number must be exactly 10 digits"),

  body("resumeUrl").optional().trim().isURL().withMessage("Resume URL must be a valid URL"),

  body("skills").optional().isArray().withMessage("Skills must be a list of strings"),

  body("skills.*").optional().isString().trim().notEmpty().withMessage("Each skill must be a non-empty string"),

  body("collegeId").optional().trim(),

  body("graduationYear").optional().isInt({ min: 2000, max: 2100 }).withMessage("Graduation year looks invalid"),

  body("projects").optional().isArray({ max: 10 }).withMessage("Projects must be a list (max 10)"),
  body("projects.*.title").optional().isString().trim().notEmpty().isLength({ max: 120 }).withMessage("Each project needs a title (max 120 chars)"),
  body("projects.*.description").optional().isString().isLength({ max: 600 }).withMessage("Project description max 600 chars"),
  body("projects.*.techStack").optional().isArray().withMessage("Project techStack must be a list"),

  body("experience").optional().isArray({ max: 10 }).withMessage("Experience must be a list (max 10)"),
  body("experience.*.role").optional().isString().trim().notEmpty().isLength({ max: 120 }).withMessage("Each experience needs a role (max 120 chars)"),
  body("experience.*.description").optional().isString().isLength({ max: 600 }).withMessage("Experience description max 600 chars"),

  body("resumeSummary").optional().isString().isLength({ max: 3000 }).withMessage("Resume summary max 3000 chars"),
];
