/*
 * Jira, for the development handoff (prds/sparks-development-handoff.md): what a story sent to Jira holds, and the one
 * call Sparks makes. This is the integration boundary: the dialog (`development-handoff.tsx`) never calls Jira, and the
 * demo's client (`sample-jira.ts`) pretends to. A real client implements `JiraClient` and replaces it; nothing else
 * changes. Code to keep.
 */

/** A Jira project a story can go to ("AutoParts Co. — E-commerce", key "ECOM"). */
type JiraProject = { id: string; key: string; name: string };

/** Someone a story can be assigned to: their name, their job title and team ("Frontend engineer · Engineering", as Share shows people), and their photo. */
type JiraPerson = { id: string; name: string; detail?: string; avatarSrc?: string };

/** Jira's standard priorities, highest first. Product content, not sample data. */
const jiraPriorities = ["Highest", "High", "Medium", "Low", "Lowest"] as const;
type JiraPriority = (typeof jiraPriorities)[number];

/** What the handoff can create: a story by default, or a task. No epics (prds/sparks-development-handoff.md, "Out of scope"). */
const jiraIssueTypes = ["Story", "Task"] as const;
type JiraIssueType = (typeof jiraIssueTypes)[number];

/** One section of the story's description, as Jira shows it: a heading, then text, or a list. `level` 3: under the section before it. */
type JiraStorySection = { heading: string; text?: string; items?: string[]; level?: 3 };

/**
 * The story as it's sent: the fields, the description section by section, and the Sparks version it's from, so the
 * story always points back to what was published (never her working copy). A real client turns `sections` into the
 * description's format (Atlassian Document Format for Jira Cloud) and `sparks` into a remote link or labels.
 */
type JiraStoryInput = {
	projectId: string;
	issueType: JiraIssueType;
	summary: string;
	priority?: JiraPriority;
	assigneeId?: string;
	sections: JiraStorySection[];
	/** Where it comes from in Sparks: the idea, the path (direction) and the published version. */
	sparks: { idea: string; path: string; version: number; url: string };
};

/** The story, once Jira has it. */
type JiraIssue = { key: string; url: string; createdAt: string };

/** The one call the handoff makes. `simulated`: nothing reaches Jira (the demo), and the dialog says so. */
type JiraClient = {
	createStory: (story: JiraStoryInput) => Promise<JiraIssue>;
	simulated?: boolean;
};

/** Why creating it failed, in words Dana can act on ("Jira didn't respond."). Clients throw it; anything else reads as a generic failure. */
class JiraError extends Error {}

export { JiraError, jiraIssueTypes, jiraPriorities, type JiraClient, type JiraIssue, type JiraIssueType, type JiraPerson, type JiraPriority, type JiraProject, type JiraStoryInput, type JiraStorySection };
