<!--
Created: Nov 28, 2026
Created by: Julio Caunedo
Last updated: Nov 28, 2026
Latest update: Created.
Scope: the development handoff in Sparks's Review step: "Development handoff" on the team assessment card and in Review status once an idea is advanced, the dialog where Dana checks and refines the Jira story Sparks drafts, creating it in Jira, and what Review shows afterwards (`DevelopmentHandoffDialog`).
Purpose: defines how an advanced idea becomes one structured, testable Jira story the development team can understand, estimate and act on without a meeting, and how the story stays tied to the published version it came from.
-->

# Development handoff — Sparks

**Location:** Review, once the decision owner advances the idea ([sparks-review.md](sparks-review.md), "The decision"). "Development handoff" is in the next step on the team assessment card and in Review status ("View full report"); both open the same dialog. It isn't a step: Plan, Prototype, Evaluate and Review stay the four steps.
**Audience:** Dana, who checks, refines and creates the story; her product team (the development team who builds it), who read it in Jira.
**Description:** a dialog where Sparks drafts a Jira story from the advanced idea, Dana checks and edits it, and creates it in Jira, linked to the published version.
**Source:** `src/layouts/autopartshub/sparks/review/development-handoff.tsx` (the dialog), `review/handoff.ts` (the draft, what's required, the story sent), `review/jira.ts` (the Jira boundary), `review/review-next.tsx` (`HandoffStep`, `ReviewNextOnCard`); sample data in `review/sample-handoff.ts` and `review/sample-jira.ts`; wired in `workspace/workspace.stories.tsx` (stories "Review Advanced", "Review Development Handoff", "Review Handoff Fails").
**Status:** built as a reference layout from this PRD, not in Figma yet. Jira is simulated: nothing is sent ("In the demo").

---

## Purpose

Dana's goal is to hand her developers something they can understand, estimate and act on, without a meeting to explain it. By the time an idea is advanced, Sparks already holds what a good story needs: the path's user stories and acceptance criteria, the success criteria, the evaluation, the team's assessments and what engineering still has to check. The handoff turns that into one Jira story, in the shape developers expect, and lets Dana check every line before it goes.

It works when the story reads as a structured document, says what's established and what's only suggested or simulated, links back to exactly what was published, and leaves how to build it, and when, to the development team.

ℹ️ Related specs: the decision, "Ready to build" and sharing the advanced idea are in [sparks-review.md](sparks-review.md), "After the decision"; the team assessment card in [sparks-review.md](sparks-review.md), "The Team assessment card"; evidence status and how Sparks labels what it knows in [sparks.md](sparks.md), "Evidence and decisions".

## Where it starts

- **When:** only once the idea is advanced, on the path that was advanced. Before the decision, or when the decision is to iterate, there's no handoff.
- **On the team assessment card,** the next step reads "{owner} advanced it." with "Share it with your team" (until it's shared) and "Development handoff", outlined, in the same place and size as the card's other next-step buttons.
- **In Review status,** after "Before your team builds it" and sharing: "Ready to hand it to development? Sparks drafts one Jira story from version 3 for your product team, the online shopping squad, with its requirements, acceptance criteria and links back to this idea. You check and refine it before it's created." and "Development handoff".
- It doesn't depend on sharing: she can hand it off before or after sharing it, or not at all.

✅ **Resolved:** the handoff replaces "Create in Jira" and its epic with one story per user story. One comprehensive story represents the path. Why: the development team needs one place that holds the requirements, criteria and context together; splitting it into stories, epics and sprints is their planning, not Dana's.

## The dialog

A large dialog that reads as a document, not a form:

1. **Header, fixed:** "Development handoff", "Review and refine the generated requirements before handing this idea off to development.", then, muted: "Drafted by Sparks from Fit check before you buy, version 3, the version your team assessed. Select any text to change it." When the draft has suggestions, it adds: "Lines marked "Suggestion" aren't settled in the idea yet: confirm or remove them. Left as they are, they go to Jira as "Proposed, to confirm"."
2. **The story, scrolling:** the Jira fields, then the story's sections, a line between each, each with its title and a muted line on what it's for.
3. **Footer, fixed:** on the left, what's missing or, when nothing is, the demo's notice; on the right, "Cancel" and "Create in Jira" (the dark button).

### The Jira fields

| Field | Default | Rule |
| --- | --- | --- |
| Jira project | Her product team's project (`AutoParts Co. — E-commerce`) | Required. A list of the projects she can create in |
| Issue type | `Story` | Required. `Story` or `Task` |
| Summary | The path's name (`Fit check before you buy`) | Required. The story's title in Jira |
| Priority (optional) | `Not set` | Jira's priorities, highest to lowest, or not set |
| Assignee (optional) | `Unassigned` | The engineers in her product team, each as in Share: their photo (or initials), name, and job title and team on the right ("Frontend engineer · Engineering"). Chosen, the field shows the photo and name |

No sprint, story points or estimates, and engineering's effort from the reviews isn't copied in: those decisions belong to the development team.

### What Sparks drafts

Each section is drafted from what the idea already holds, at the published version:

| Section | Holds | From |
| --- | --- | --- |
| User story | One sentence: "As a customer buying online, I want to check that a part fits my vehicle before I buy it, so that I don't order the wrong part and have to send it back." | The path's user stories |
| Context and objective | The problem with its numbers and sources, what the path does, and the objective: "25% fewer online orders returned as "doesn't fit" within 3 months of launch, without hurting online sales", and what isn't part of it | The problem brief, the success criteria, "What we'll build" |
| Functional requirements | What it must do, one line each: identify the vehicle (VIN, a repair invoice, or year, make, model, trim and engine), confirm a vehicle read from a VIN or invoice, save it and change it, show fit on every product page, tell fits, doesn't fit and not sure apart, guide the customer when fit can't be confirmed, record what the success criteria need | The user stories, the prototype, "What to track" |
| Acceptance criteria | Numbered, Given / When / Then, each testable on its own: the idea's criteria as they are, then any Sparks suggests | "How to know it's done", with any clarification Dana made |
| Business rules | The rules it follows: a vehicle read from a VIN or invoice is saved only once confirmed; a part that doesn't fit can't be added to the cart; "Fits" only when the fit data covers the trim and engine; the return policy doesn't change | The prototype, the acceptance criteria, the success criteria |
| Implementation considerations | What it depends on and what engineering still has to check: vehicle catalog coverage, VIN lookup, invoice recognition, part compatibility data and the gaps for older vehicles, what's available (saved vehicles from Sales), the holiday freeze, and each "For engineering to check" question with how ("To check: …") | "What it needs to be built", "For engineering to check" |
| Known issues and open questions | Four groups: **Confirmed issues** (open findings, gaps a team confirmed), **Unvalidated assumptions** (what the evaluation left unknown, that the effect is simulated, a team's doubt), **Open questions**, **To validate with real customers** | "Known issues", the evaluation's assumptions, the team's assessments, "Open questions", "For the UX team to test with real people" |
| Success criteria | Three groups: **Targets** (the main measure with today's value, the target, what's watched, what must not get worse), **Simulated projections** (each measure's estimate and its method, "a projection, not a measured result"), **Measured outcomes** ("None yet: measured after launch.") | The success criteria in Plan, the evaluation |
| References | Links, each with what it is: the prototype ("Fit check before you buy, version 3, published Nov 26, 2026"), the product specifications (the idea for review, version 3), the evaluation report (the run, its version and estimate, "simulated"), the team assessment ("5 of 5 assessments, version 3") and the idea in Sparks | The published version |

### Rules for the draft

- **Nothing new.** Sparks restates and organizes what the idea holds ([sparks-review.md](sparks-review.md), "What's reviewed"). A requirement, criterion or rule nothing in the idea settles is marked **"Suggestion"**, for Dana to confirm, edit or remove. In the example: offering a next step when fit can't be confirmed (when the prototype doesn't), changing the vehicle updates fit (a criterion), one saved vehicle at a time and re-checking the cart (rules).
- **Simulation is never a result.** Projections stay apart from targets and from measured outcomes, and say their method; the assumptions say the effect comes from AI simulation and business data, not real customers. With Evaluate skipped, the assumptions say so and there are no projections and no evaluation report.
- **No technical decisions.** Implementation considerations name dependencies, data and what's still to check, never an architecture or a choice engineering hasn't made.
- **The published version.** The story is drafted from, and links to, the version the teams assessed, never her working copy.
- **By path.** Each direction drafts its own story (its own user story, requirements and rules); the problem, objective and success criteria are the idea's.

## Editing it

- **Every line edits in place.** Text reads as text; hovered, it shows a soft fill; selected, it's a field with the focus ring, growing with what's typed. The fields at the top are a select or a text field.
- **Lists:** Enter at the end of a line starts a new one after it; Backspace on an empty line removes it; "×" (on hover or focus, with "Remove" in its tooltip) removes a line; "Add a requirement" (or "Add criteria", "Add a rule"…) adds one at the end, ready to type.
- **Suggestions:** "Confirm" under a suggestion makes it established: the "Suggestion" label goes, and it goes to Jira without "Proposed, to confirm".
- **Kept:** closing the dialog ("Cancel", the ×, Esc or outside it) keeps every edit; "Development handoff" opens it as she left it. Sparks drafts again only for a newer published version.
- **References** aren't edited: they point at the published version.

✅ **Resolved:** suggestions don't stop her from creating the story; left unconfirmed, they go to Jira marked "Proposed, to confirm". Why: the development team sees what still needs a decision, where they'd discuss it, and Dana isn't blocked on a detail nobody has decided.

## Creating it

1. **Required:** a Jira project, an issue type, a summary, the user story, at least one functional requirement and at least one acceptance criterion. While one is missing, the empty field is outlined in red with what to add under it ("Add a summary: it's the story's title in Jira."), the footer says "To create the story, add a summary." (every missing item, in words) with "Show me", which scrolls to the first and focuses it, and "Create in Jira" can't be selected.
2. **"Create in Jira"** sends the story. While it's created, the button reads "Creating in Jira…", nothing can be edited, and "Cancel", the ×, Esc and selecting outside don't close it, so it's sent once and she knows whether it went.
3. **If it fails:** an error above the buttons, "The story wasn't created: Jira didn't respond. Everything you wrote is still here.", with "Try again". Every edit stays; "Create in Jira" tries again too.
4. **Created:** the dialog shows "Your story is now in Jira", "The requirements, acceptance criteria, and prototype references have been added to Jira and are available for your development team.", then the Jira issue (`ECOM-1284`), the summary, the Jira project and the date created, and "It links to version 3 of the idea and its prototype. Changes you make in Sparks from now on don't update it; your team plans and builds it from Jira." Then "Done" and "View in Jira" (the dark button), which opens the story in a new tab.

### What goes to Jira

The fields, then the description in the sections above, in order (empty ones left out; "Measured outcomes" says "None yet: measured after launch."), each suggestion still unconfirmed starting "Proposed, to confirm:", and the references with their addresses. The story also carries the idea, the path and the published version it comes from, so it always links back to that version.

## After it's created

- **On the card:** "{owner} advanced it. Its story is in Jira as ECOM-1284." ("It's shared with your team, and its story is in Jira as ECOM-1284." once shared), and "View in Jira" in place of "Development handoff".
- **In Review status:** "Its story is in Jira for your team to plan: ECOM-1284, in AutoParts Co. — E-commerce, from version 3." with a check, then, muted, "Changes you make to the idea here don't update the story.", and "View in Jira".
- **One story per published version.** Once a version is handed off, "Development handoff" doesn't come back for it, so the same version can't be created twice. A newer published version would offer it again, with a new draft.
- **One way.** The story is created once and doesn't sync. The idea in Sparks stays where decisions are recorded.
- **Not "in development".** Nothing says development has started: creating the story puts it where the team plans; the team decides when and how.

## In the demo

- Nothing is sent to Jira. The projects (`AutoParts Co. — E-commerce`, `Catalog`, `Mobile app`, `Store systems`), the assignees and the key (`ECOM-1284`) are made up, and "View in Jira" opens a placeholder address (jira.example.com).
- The footer says so when nothing is missing: "Demo: the story is simulated. Nothing is sent to Jira."
- Creating takes about a second and a half. The story "Review Handoff Fails" fails the first try, to show the error and "Try again".
- The draft's text is sample text, written per direction (Fit check before you buy, Fit check at checkout, the two that can be advanced); a direction without its own falls back to its user stories.

ℹ️ For developers: the dialog never calls Jira. `jira.ts` defines the one call (`JiraClient.createStory`) and what's sent (`JiraStoryInput`); `handoff.ts` turns the draft into it. A real client replaces `createSampleJiraClient` and nothing else changes.

⚠️ **Gap:** connecting AutoPartsHUB to the company's Jira, which projects Dana can create in, and who can create there aren't decided; they need the integration.

## States

| State | What shows | What Dana can do |
| --- | --- | --- |
| Not advanced | No "Development handoff" | — |
| Ready | "Development handoff" on the card and in Review status | Open it |
| Draft | The dialog with Sparks's draft and her edits | Edit, confirm or remove suggestions, cancel (edits kept), create |
| Something missing | The empty field outlined, what to add under it, the footer's "To create the story, add …" with "Show me"; "Create in Jira" can't be selected | Fill it in |
| Creating | "Creating in Jira…"; nothing editable; it can't be closed | Wait |
| Failed | "The story wasn't created: … Everything you wrote is still here." with "Try again" | Try again, edit, cancel |
| Created | "Your story is now in Jira" with the key, summary, project and date | View in Jira, Done |
| Handed off | The key and "View in Jira" on the card and in Review status | View in Jira |

## On phones

The dialog takes the screen's width, the fields one per row, the header shorter (the "Drafted by Sparks…" line scrolls with the story) so there's room to read, and the footer's buttons full width, "Create in Jira" first. "×" shows on every line without hovering.

## Accessibility

- The dialog is named "Development handoff" and described by its first line; focus goes to the dialog when it opens and back where it was when it closes.
- Each line is a field named for its section and number ("Functional requirement 3", "Acceptance criterion 2 (suggestion)"); "Remove" and "Confirm" name the line they act on.
- A missing field is marked invalid and described by what to add; the footer's message is announced as it changes.
- "Creating in Jira…" marks the button busy. The error is announced. Created, focus moves to "Your story is now in Jira".
- "View in Jira" and the references say they open a new tab. No state is told by color alone: "Suggestion" is a word, a missing field says what's missing.

## Acceptance Criteria

- Given the idea isn't advanced, then neither the card nor Review status shows "Development handoff".
- Given it's advanced, then the card's next step shows "Development handoff" where "Create in Jira" was, outlined, and Review status shows it after sharing; both open the same dialog. The steps stay Plan, Prototype, Evaluate, Review.
- The dialog opens with the project `AutoParts Co. — E-commerce`, the type `Story`, the summary `Fit check before you buy`, no priority and unassigned, and every section drafted from the advanced path and its published version.
- The functional requirements and acceptance criteria match the advanced path; the idea's acceptance criteria appear as they are, in Given / When / Then.
- Known issues and open questions keep four groups: confirmed issues, unvalidated assumptions, open questions, and what to validate with real customers; nothing simulated reads as measured.
- Success criteria keep targets, simulated projections and measured outcomes apart; measured outcomes reads "None yet: measured after launch."
- The references link to the published version (version 3), not to her working copy.
- Every line can be edited; Enter adds a line, Backspace on an empty line removes it, "×" removes one, "Add …" adds one; "Confirm" clears a suggestion.
- Given she edits the draft and closes it, when she opens "Development handoff" again, then her edits are there.
- Given a required field is empty, then it's marked, the footer says what to add with "Show me", and "Create in Jira" can't be selected.
- Given she selects "Create in Jira", then it reads "Creating in Jira…", nothing can be edited or closed, and a second selection sends nothing.
- Given creating fails, then the error shows with "Try again", every edit is kept, and "Try again" creates it.
- Given it's created, then the dialog shows "Your story is now in Jira" with the key, summary, project and date, "View in Jira" opens the story in a new tab, and "Done" closes it.
- After it's created, the card says "Its story is in Jira as ECOM-1284" with "View in Jira", Review status shows the key, the project and the version, and "Development handoff" doesn't show again for that version.
- No copy says development has started.
- Publishing, the team assessment, the reminder, sharing and Review status's other parts work as before.

## Open Questions

- 🙋 Should an unconfirmed suggestion stop "Create in Jira"? Today it goes to Jira marked "Proposed, to confirm". Recommended: keep it, and see whether teams act on the marks.
- 🙋 A clarification Dana makes after the draft (an "Unclear" fix, [sparks-review.md](sparks-review.md), "Something unclear after it advances") doesn't change a draft she already has, and after the story is created nothing reaches Jira. Should Sparks update the draft, or add a Jira comment once it's created?
- 🙋 "Cancel" keeps her edits. Does it read as discarding them? "Close" would say what it does.
- 🙋 Should the story include "What to track" and "Design notes" as their own sections, or is the tracking line in the functional requirements enough?

## Out of scope

- Epics, splitting the idea into several stories, sprints, backlog, story points and estimates: the development team's planning, in Jira.
- Syncing changes either way between Sparks and Jira.
- The decision and sharing the advanced idea: [sparks-review.md](sparks-review.md), "After the decision".
