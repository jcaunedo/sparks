import type { JiraIssue, JiraIssueType, JiraPriority, JiraStoryInput, JiraStorySection } from "./jira";

/*
 * The development handoff's draft (prds/sparks-development-handoff.md): the Jira story Sparks drafts from an advanced
 * idea, which Dana checks and edits before it's created, what's still missing, and the story it becomes. No UI here:
 * the dialog (`development-handoff.tsx`) shows and edits it, `jira.ts` sends it. Code to keep.
 */

/**
 * One line of a list section (a requirement, a criterion, a rule…). `suggested`: Sparks added it and nothing in the idea
 * settles it yet, so it's marked for Dana to confirm; unconfirmed, it goes to Jira marked "Proposed, to confirm".
 */
type HandoffItem = { id: string; text: string; suggested?: boolean };

/** Known issues and open questions, kept apart by how sure they are. */
const handoffIssueKinds = ["confirmed", "assumption", "question", "real-users"] as const;
type HandoffIssueKind = (typeof handoffIssueKinds)[number];

/** Success criteria, kept apart so a simulated projection never reads as a target or a result. */
const handoffSuccessKinds = ["target", "projection", "measured"] as const;
type HandoffSuccessKind = (typeof handoffSuccessKinds)[number];

/** A link back to Sparks, at the published version the story comes from. */
type HandoffReference = { id: string; label: string; detail: string; href: string };

/** Where the story comes from: the idea, the path (direction) it builds, and the version published to the teams. */
type HandoffSource = { idea: string; path: string; version: number; publishedAt: string; url: string };

type HandoffDraft = {
	source: HandoffSource;
	/** Jira's fields. */
	projectId: string;
	issueType: JiraIssueType;
	/** The path's name by default ("Fit check before you buy"). */
	summary: string;
	/** Not set by default. */
	priority?: JiraPriority;
	/** Unassigned by default. */
	assigneeId?: string;
	/** The story's content, section by section. */
	userStory: string;
	context: string;
	functional: HandoffItem[];
	acceptance: HandoffItem[];
	rules: HandoffItem[];
	implementation: HandoffItem[];
	issues: Record<HandoffIssueKind, HandoffItem[]>;
	success: Record<HandoffSuccessKind, HandoffItem[]>;
	/** Fixed: they point at the published version, so they aren't edited. */
	references: HandoffReference[];
};

/**
 * Where the handoff stands. `created` keeps the story and the version it came from: one story per published version,
 * so the same version can't be handed off twice.
 */
type HandoffSubmission =
	| { status: "draft" }
	| { status: "creating" }
	| { status: "failed"; error: string }
	| { status: "created"; issue: JiraIssue; project: string; summary: string; version: number };

/** A required field, by what to focus to fix it. */
type HandoffRequired = "projectId" | "issueType" | "summary" | "userStory" | "functional" | "acceptance";

const filled = (items: HandoffItem[]) => items.some((item) => item.text.trim());

/** What's still missing before the story can be created, in the order the dialog shows the fields. */
function handoffMissing(draft: HandoffDraft): { field: HandoffRequired; label: string }[] {
	const missing: { field: HandoffRequired; label: string }[] = [];
	if (!draft.projectId) missing.push({ field: "projectId", label: "a Jira project" });
	if (!draft.issueType) missing.push({ field: "issueType", label: "an issue type" });
	if (!draft.summary.trim()) missing.push({ field: "summary", label: "a summary" });
	if (!draft.userStory.trim()) missing.push({ field: "userStory", label: "the user story" });
	if (!filled(draft.functional)) missing.push({ field: "functional", label: "at least one functional requirement" });
	if (!filled(draft.acceptance)) missing.push({ field: "acceptance", label: "at least one acceptance criterion" });
	return missing;
}

/** "a summary, the user story and at least one acceptance criterion". */
const inWords = (labels: string[]) => (labels.length < 2 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`);

/** Section titles, the same in the dialog and in Jira. */
const handoffIssueTitles: Record<HandoffIssueKind, string> = {
	confirmed: "Confirmed issues",
	assumption: "Unvalidated assumptions",
	question: "Open questions",
	"real-users": "To validate with real customers",
};
const handoffSuccessTitles: Record<HandoffSuccessKind, string> = {
	target: "Targets",
	projection: "Simulated projections",
	measured: "Measured outcomes",
};

/** A line as Jira gets it: an unconfirmed suggestion says so. */
const lineOf = (item: HandoffItem) => (item.suggested ? `Proposed, to confirm: ${item.text.trim()}` : item.text.trim());
const linesOf = (items: HandoffItem[]) => items.filter((item) => item.text.trim()).map(lineOf);

/** The draft as a Jira story: its fields, its sections (empty ones left out) and the Sparks version it's from. */
function handoffToJiraStory(draft: HandoffDraft): JiraStoryInput {
	const list = (heading: string, items: HandoffItem[], level?: 3): JiraStorySection[] =>
		linesOf(items).length ? [{ heading, items: linesOf(items), level }] : [];
	return {
		projectId: draft.projectId,
		issueType: draft.issueType,
		summary: draft.summary.trim(),
		priority: draft.priority,
		assigneeId: draft.assigneeId,
		sections: [
			{ heading: "User story", text: draft.userStory.trim() },
			...(draft.context.trim() ? [{ heading: "Context and objective", text: draft.context.trim() }] : []),
			...list("Functional requirements", draft.functional),
			...list("Acceptance criteria", draft.acceptance),
			...list("Business rules", draft.rules),
			...list("Implementation considerations", draft.implementation),
			{ heading: "Known issues and open questions" },
			...handoffIssueKinds.flatMap((kind) => list(handoffIssueTitles[kind], draft.issues[kind], 3)),
			{ heading: "Success criteria" },
			...handoffSuccessKinds.flatMap((kind) =>
				kind === "measured" && !linesOf(draft.success.measured).length
					? [{ heading: handoffSuccessTitles.measured, text: "None yet: measured after launch.", level: 3 as const }]
					: list(handoffSuccessTitles[kind], draft.success[kind], 3),
			),
			{ heading: "References", items: draft.references.map((ref) => `${ref.label} (${ref.detail}): ${ref.href}`) },
		],
		sparks: { idea: draft.source.idea, path: draft.source.path, version: draft.source.version, url: draft.source.url },
	};
}

export {
	handoffIssueKinds,
	handoffIssueTitles,
	handoffMissing,
	handoffSuccessKinds,
	handoffSuccessTitles,
	handoffToJiraStory,
	inWords,
	type HandoffDraft,
	type HandoffIssueKind,
	type HandoffItem,
	type HandoffReference,
	type HandoffRequired,
	type HandoffSource,
	type HandoffSubmission,
	type HandoffSuccessKind,
};
