import { sampleShareMemberFor } from "../shared/sample-share";
import { JiraError, type JiraClient, type JiraPerson, type JiraProject } from "./jira";

/*
 * Jira in the demo (prds/sparks-development-handoff.md, "In the demo"): made-up projects, people and issue keys, and a
 * client that pretends to create the story. Nothing is sent. Replace it with a real `JiraClient` (`jira.ts`).
 */

/** The projects Dana can create in. Her product team, the online shopping squad, plans in E-commerce: it's the default. */
export const sampleJiraProjects: JiraProject[] = [
	{ id: "ecom", key: "ECOM", name: "AutoParts Co. — E-commerce" },
	{ id: "cat", key: "CAT", name: "AutoParts Co. — Catalog" },
	{ id: "mob", key: "MOB", name: "AutoParts Co. — Mobile app" },
	{ id: "str", key: "STR", name: "AutoParts Co. — Store systems" },
];

/**
 * The engineers in the online shopping squad a story can be assigned to, from the company directory, so each reads as in
 * Share (their title and team, their photo or initials). Unassigned by default.
 */
export const sampleJiraAssignees: JiraPerson[] = ["Jordan Lee", "Ethan Brooks", "Nina Kowalski", "Omar Haddad"].map((name) => {
	const person = sampleShareMemberFor(name);
	return { id: person.id, name: person.name, detail: person.detail, avatarSrc: person.avatarSrc };
});

/** The next issue number in each project, for the key the story gets ("ECOM-1284"). */
const nextNumber: Record<string, number> = { ecom: 1284, cat: 377, mob: 912, str: 205 };

/** How long creating the story takes in the demo. */
export const sampleJiraCreateMs = 1600;

/**
 * The demo's Jira: waits `sampleJiraCreateMs`, then returns the next key in the project, at a placeholder address
 * (jira.example.com: replace it with the company's Jira). `failFirst`: the first try fails, as if Jira didn't respond,
 * to show the failure and "Try again".
 */
export function createSampleJiraClient({ failFirst = false }: { failFirst?: boolean } = {}): JiraClient {
	let tries = 0;
	return {
		simulated: true,
		createStory: (story) =>
			new Promise((resolve, reject) => {
				tries += 1;
				const failing = failFirst && tries === 1;
				window.setTimeout(() => {
					if (failing) {
						reject(new JiraError("Jira didn't respond."));
						return;
					}
					const project = sampleJiraProjects.find((p) => p.id === story.projectId) ?? sampleJiraProjects[0];
					const key = `${project.key}-${nextNumber[project.id] ?? 1}`;
					resolve({ key, url: `https://jira.example.com/browse/${key}`, createdAt: new Date().toISOString() });
				}, sampleJiraCreateMs);
			}),
	};
}
