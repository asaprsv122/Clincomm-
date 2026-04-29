# Student-first product scope update

## Product positioning

ClinComm is now framed as a student practice platform. Students are the primary users who enter simulated patient encounters, review AI feedback, and repeat scenarios to improve clinical communication skills.

Educators are not expected to run training sessions themselves. Their role is supervisory and administrative: manage cohorts, review student outcomes, identify weak scenarios, export reports, and provide follow-up feedback.

## Role separation

### Student

- Select scenarios from the library.
- Read the scenario-specific simulated case sheet.
- Conduct the simulated patient conversation.
- Receive AI supervisor feedback after the session.
- Review practice history and progress analytics.
- Complete assigned or recommended exercises.

### Educator / course manager

- View class-level performance.
- Review individual student practice history.
- Identify students who need follow-up.
- Identify scenarios where the class struggles.
- Export reports for advising, curriculum review, and accreditation.
- Optionally leave comments on completed student sessions.

## UX implication

The educator console should avoid language that implies educators are also trainees. It should use wording such as "student practice management", "cohort outcomes", "student follow-up", and "scenario difficulty audit" rather than "start training" or "teacher practice".

## Case sheet implication

The case sheet is primarily a student-facing pre-encounter document. It should provide enough clinical context to make the simulation realistic, but it should not reveal hidden standardized-patient prompts, escalation rules, scoring rubric details, or ideal responses.

If a teacher-facing case view is added later, it should be positioned as a review/configuration screen, not as a training flow.
