import {
  bugReportSchema,
  featureRequestSchema,
  generalFeedbackSchema,
  ratingSchema,
} from "./schemas";

describe("feedback form validation", () => {
  it("requires a meaningful general feedback message", () => {
    expect(generalFeedbackSchema.safeParse({ message: "Too short" }).success).toBe(false);
    expect(generalFeedbackSchema.safeParse({ message: "A useful message with enough detail." }).success).toBe(true);
  });

  it("validates feature request title and description lengths", () => {
    expect(featureRequestSchema.safeParse({ title: "Idea", description: "This description is long enough." }).success).toBe(false);
    expect(featureRequestSchema.safeParse({ title: "Add a shared timeline", description: "This description is long enough to explain the requested feature." }).success).toBe(true);
  });

  it("validates bug report details", () => {
    expect(bugReportSchema.safeParse({ title: "Crash", description: "It broke." }).success).toBe(false);
    expect(bugReportSchema.safeParse({ title: "App closes on launch", description: "The app closes after I tap the dashboard icon." }).success).toBe(true);
  });

  it("accepts ratings from one to five and optional comments", () => {
    expect(ratingSchema.safeParse({ rating: 5, comment: "" }).success).toBe(true);
    expect(ratingSchema.safeParse({ rating: 0, comment: "" }).success).toBe(false);
    expect(ratingSchema.safeParse({ rating: 6, comment: "" }).success).toBe(false);
  });
});
