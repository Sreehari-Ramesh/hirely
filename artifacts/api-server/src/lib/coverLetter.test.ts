import assert from "node:assert/strict";
import test from "node:test";
import { fillerFound, gapAdmissions } from "./coverLetter";

test("sentences that volunteer a gap are found", () => {
  const gap = "My CV does not state fluent Arabic or experience with UAE Central Bank regulation.";
  assert.deepEqual(gapAdmissions(`I launched card payments in three markets. ${gap} I would welcome a conversation.`), [gap]);
  for (const s of ["I don’t speak Arabic.", "I have not worked with SAP.", "I lack a PMP.", "I am not certified in AWS.", "Arabic is not listed on my CV."]) {
    assert.equal(gapAdmissions(s).length, 1, s);
  }
});

test("ordinary letter sentences are left alone", () => {
  const letter = "Dear team,\n\nI am a Product Manager with six years at Acme Pay. I cut onboarding time by 40 percent, not by adding staff but by removing steps.\n\nMy CV is attached. Please do not hesitate to call.";
  assert.deepEqual(gapAdmissions(letter), []);
  assert.deepEqual(fillerFound("I am passionate about dynamic teams."), ["passionate", "dynamic"]);
});
