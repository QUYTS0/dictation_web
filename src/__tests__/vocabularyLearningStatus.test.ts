import {
  getVocabularyLearningStatus,
  inferVocabularyItemKind,
} from "@/lib/utils/vocabulary";

describe("getVocabularyLearningStatus", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  it("classifies a never-reviewed item as new, even though next_review_at defaults to a past instant", () => {
    // next_review_at is set to "now()" at insert time by the DB default, so
    // by the time this is read it's always <= now — must not be read as "due".
    expect(
      getVocabularyLearningStatus(
        { next_review_at: "2026-06-15T11:59:00.000Z", last_reviewed_at: null },
        now
      )
    ).toBe("new");
  });

  it("classifies a legacy row (reviewed=null, arbitrary next_review_at) as new", () => {
    expect(
      getVocabularyLearningStatus(
        { next_review_at: "2020-01-01T00:00:00.000Z", last_reviewed_at: null },
        now
      )
    ).toBe("new");
  });

  it("classifies a reviewed item whose next review is in the future as learning", () => {
    expect(
      getVocabularyLearningStatus(
        { next_review_at: "2026-06-20T00:00:00.000Z", last_reviewed_at: "2026-06-15T00:00:00.000Z" },
        now
      )
    ).toBe("learning");
  });

  it("classifies a reviewed item whose next review has passed as due", () => {
    expect(
      getVocabularyLearningStatus(
        { next_review_at: "2026-06-10T00:00:00.000Z", last_reviewed_at: "2026-06-01T00:00:00.000Z" },
        now
      )
    ).toBe("due");
  });

  it("treats next_review_at exactly equal to now as due (boundary is inclusive)", () => {
    expect(
      getVocabularyLearningStatus(
        { next_review_at: now.toISOString(), last_reviewed_at: "2026-06-01T00:00:00.000Z" },
        now
      )
    ).toBe("due");
  });

  it("classifies a failed review (repetitions reset to 0, but last_reviewed_at set) as due, not new", () => {
    // A scheduled review sets last_reviewed_at even for grade "again"
    // (fn_record_vocabulary_review_v2, migration 052, resets repetitions to 0
    // for "again", but always stamps last_reviewed_at).
    expect(
      getVocabularyLearningStatus(
        { next_review_at: "2026-06-15T12:00:00.000Z", last_reviewed_at: "2026-06-15T12:00:00.000Z" },
        now
      )
    ).toBe("due");
  });
});

describe("inferVocabularyItemKind", () => {
  it("classifies a single-word term as a word", () => {
    expect(inferVocabularyItemKind({ term: "reimburse", sentence_context: "Please reimburse me." })).toBe(
      "word"
    );
  });

  it("classifies a multi-word term as a phrase", () => {
    expect(
      inferVocabularyItemKind({
        term: "go a long way toward",
        sentence_context: "Small habits go a long way toward better health.",
      })
    ).toBe("phrase");
  });

  it("classifies a term equal to its own sentence context as a sentence", () => {
    const text = "We had to postpone the meeting.";
    expect(inferVocabularyItemKind({ term: text, sentence_context: text })).toBe("sentence");
  });
});
