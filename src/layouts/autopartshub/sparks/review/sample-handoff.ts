import type { FitCheckChanges } from "../prototype/fit-check-prototype";
import type { Evaluation } from "../validate/validate-panel";
import type { HandoffDraft, HandoffItem } from "./handoff";
import type { ConceptForReview, Reviewer } from "./review-panel";

/*
 * The Jira story Sparks drafts for the development handoff (prds/sparks-development-handoff.md, "What Sparks drafts"):
 * restated from what the idea already holds (the path, the published version, the success criteria, the evaluation and
 * the team's assessments), nothing new. What isn't settled anywhere is marked `suggested`, for Dana to confirm. In the
 * product an AI writes it from the same sources; here it's sample text, by direction.
 */

/** What the draft is made from. */
export type HandoffInputs = {
	/** The idea's name ("Wrong-part returns"). */
	idea: string;
	/** The path that advanced: its id (the direction) and name, the story's summary. */
	path: { id: string; name: string };
	/** The version published to the teams, and when (ISO): the story points at it, not at her working copy. */
	version: number;
	publishedAt: string;
	concept: ConceptForReview;
	changes: FitCheckChanges;
	/** The last finished evaluation; none when Evaluate was skipped. */
	evaluation?: Evaluation;
	reviewers: Reviewer[];
	/** Where each reference opens: the published idea and its prototype, at that version, and the rest of the idea in Sparks. */
	links: { idea: string; specs: string; prototype: string; evaluation: string; assessment: string };
	/** The Jira project it goes to by default: her product team's. */
	projectId: string;
};

/** What differs by direction: the user story, what it must do, the rules, and what the team assessment raised. */
type HandoffContent = {
	userStory: string;
	/** What the path does, in a sentence, for "Context and objective". */
	does: string;
	functional: HandoffItem[];
	/** Criteria beyond the idea's own (which come first, as they are). */
	acceptance: HandoffItem[];
	rules: HandoffItem[];
	/** Implementation considerations before the idea's "What it needs" and engineering's questions. */
	implementation: HandoffItem[];
	confirmed: HandoffItem[];
	assumptions: HandoffItem[];
};

const established = (text: string): Omit<HandoffItem, "id"> => ({ text });
const suggested = (text: string): Omit<HandoffItem, "id"> => ({ text, suggested: true });
const numbered = (prefix: string, items: Omit<HandoffItem, "id">[]): HandoffItem[] => items.map((item, i) => ({ ...item, id: `${prefix}-${i + 1}` }));

const fitCheck = (changes: FitCheckChanges): HandoffContent => ({
	userStory:
		"As a customer buying online, I want to check that a part fits my vehicle before I buy it, so that I don't order the wrong part and have to send it back.",
	does: "customers save their vehicle once, then every product page says whether the part fits it, before they add it to the cart.",
	functional: numbered("fr", [
		established("Let customers identify their vehicle by its VIN, by uploading a past repair invoice, or by entering its year, make, model, trim and engine."),
		established("Before saving a vehicle read from a VIN or an invoice, ask the customer to confirm it's theirs."),
		established('Save the customer\'s vehicle and show it at the top of every page, with "Change" to switch to another one.'),
		established(`On every product page, show whether the part fits the saved vehicle${changes.fitAbovePrice ? ", right under the part's name" : ""}.`),
		established("Clearly tell apart three states: fits, doesn't fit, and not sure (the fit data doesn't cover the vehicle)."),
		established('For a part that doesn\'t fit, make "Add to cart" unavailable and list parts that fit.'),
		changes.unsureHelp
			? established('When fit can\'t be confirmed, say why, with "See the fit list" and "Ask a store".')
			: established("When fit can't be confirmed, say why."),
		...(changes.unsureHelp ? [] : [suggested("When fit can't be confirmed, offer a next step, such as the part's fit list or asking a store.")]),
		established("Update the fit shown on every page when the customer changes their vehicle."),
		established('Record every online return marked "doesn\'t fit" with its order, and what the customer was told about fit when they ordered, so the success criteria can be measured.'),
	]),
	acceptance: numbered("ac-extra", [suggested("Given I change my saved vehicle, when I open a product page, then it shows whether the part fits the new vehicle.")]),
	rules: numbered("br", [
		established("A vehicle read from a VIN or a repair invoice is saved only after the customer confirms it's theirs."),
		established("A part that doesn't fit the saved vehicle can't be added to the cart from its page."),
		established('A part reads "Fits" only when its fit data covers the vehicle\'s trim and engine; otherwise it reads "We\'re not sure this fits", with why.'),
		established("The return policy doesn't change."),
		suggested("A customer saves one vehicle at a time. Professional mechanics may need more than one: it's an open question."),
		suggested("Parts already in the cart are checked again when the customer changes their vehicle."),
	]),
	implementation: numbered("ic", [
		established("Vehicle catalog coverage: the vehicles customers pick from need their trim and engine, since the fit checks depend on them."),
		established("VIN lookup: reading a vehicle from its VIN isn't available yet; it's pretend in the prototype."),
		established("Invoice recognition: reading a vehicle from a repair invoice isn't available yet, and isn't proven on real invoices."),
		established("Part compatibility data: available from the catalog, but missing for about 1 in 8 parts on vehicles over 15 years old."),
	]),
	confirmed: numbered("ci", [
		established("Fit data is missing for about 1 in 8 parts on vehicles over 15 years old, so those customers would often see \"We're not sure this fits\" (evaluation, and the catalog team's assessment)."),
	]),
	assumptions: numbered("ua", [established("Invoices can be read accurately enough to identify the vehicle. Engineering wants it tried on real invoices first (team assessment).")]),
});

const checkoutCheck = (changes: FitCheckChanges): HandoffContent => ({
	userStory:
		"As a customer buying online, I want to know at checkout whether everything in my cart fits my vehicle, so that I can swap a part that doesn't before I pay.",
	does: `checkout checks every item against the customer's vehicle and offers a part that fits in place of one that doesn't${changes.cartCheck ? "; the fit is also checked as parts go in the cart" : ""}.`,
	functional: numbered("fr", [
		established("At checkout, show whether each item fits the saved vehicle."),
		established("Without a saved vehicle, ask for its year, make, model, trim and engine before checking out."),
		established('For an item that doesn\'t fit, offer the part that fits, with "Swap", without leaving checkout.'),
		established('For an item with no fit data for the vehicle, say "We\'re not sure this fits" and why.'),
		...(changes.cartCheck ? [established("When a part goes in the cart, say whether it fits, with a swap if it doesn't.")] : []),
		...(changes.otherVehicle ? [established('Let customers check out for "Another vehicle", by its year, make and model.')] : []),
		established('Record every online return marked "doesn\'t fit" with its order, and whether the fit was shown at checkout, so the success criteria can be measured.'),
	]),
	acceptance: [],
	rules: numbered("br", [
		established("The return policy doesn't change."),
		suggested("A swapped part keeps the original's price when it costs more."),
	]),
	implementation: numbered("ic", [
		established("Part compatibility data: available from the catalog, but missing for some parts on older vehicles."),
		established("Order changes: checkout has to replace an item in the order when the customer swaps it."),
	]),
	confirmed: [],
	assumptions: numbered("ua", [established("Customers don't give up the order when checkout says an item doesn't fit (simulated; a live test should confirm online sales hold).")]),
});

const contentByDirection: Record<string, (changes: FitCheckChanges) => HandoffContent> = {
	"fit-check": fitCheck,
	"checkout-check": checkoutCheck,
};

/** Any other direction: its first user story, and what the idea's user stories already say it must do. */
const fromStories = (concept: ConceptForReview): HandoffContent => ({
	userStory: concept.stories[0]?.story ?? "",
	does: "",
	functional: numbered(
		"fr",
		concept.stories.map((item) => established(item.story)),
	),
	acceptance: [],
	rules: numbered("br", [established("The return policy doesn't change.")]),
	implementation: [],
	confirmed: [],
	assumptions: [],
});

/** "Business data analysis" → "business data analysis"; "AI simulation" stays. */
const inSentence = (text: string) => (/^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
/** "Rough effort…" and engineering's effort stay out: estimates are the development team's. */
const isEstimate = (line: string) => /^(Rough effort|Effort):/.test(line);

/** Sparks's draft of the story, from everything the idea holds, at the published version. */
export function sampleHandoffDraft({ idea, path, version, publishedAt, concept, changes, evaluation, reviewers, links, projectId }: HandoffInputs): HandoffDraft {
	const content = contentByDirection[path.id]?.(changes) ?? fromStories(concept);
	const assessed = reviewers.filter((r) => r.view).length;
	const main = evaluation?.measures[0];
	// The idea's own lines, after the direction's: what it needs, minus what the direction already says, and engineering's questions.
	const covered = (line: string) => /^(Reading VINs|Fit data)/.test(line) && path.id === "fit-check";
	const unknown = evaluation?.assumptions.filter((a) => a.status === "Still unknown") ?? [];
	return {
		source: { idea, path: path.name, version, publishedAt, url: links.specs },
		projectId,
		issueType: "Story",
		summary: path.name,
		userStory: content.userStory,
		context: [
			'Customers buying parts online can\'t tell whether a part fits their exact vehicle, so they order the wrong one and send it back: 18,400 online orders came back as "doesn\'t fit" in 90 days, 1 in 9 online returns, costing about $410,000 in return shipping and handling (business performance, Aug–Oct 2026). It hits do-it-yourself customers with older vehicles hardest.',
			content.does ? `${path.name}: ${content.does}` : "",
			'Objective: 25% fewer online orders returned as "doesn\'t fit" within 3 months of launch, without hurting online sales (today, 3.1% of visits end in an order). Changing the return policy isn\'t part of this.',
		]
			.filter(Boolean)
			.join("\n\n"),
		functional: content.functional,
		acceptance: [
			...numbered(
				"ac",
				concept.stories.flatMap((item) => item.criteria).map(established),
			),
			...content.acceptance,
		],
		rules: content.rules,
		implementation: [
			...content.implementation,
			...numbered(
				"ic-idea",
				concept.build.filter((line) => !isEstimate(line) && !covered(line)).map(established),
			),
			...numbered(
				"ic-eng",
				concept.engineering.map((line) => established(`To check: ${line}`)),
			),
		],
		issues: {
			confirmed: [...content.confirmed, ...numbered("ki", concept.knownIssues.map(established))],
			assumption: [
				...numbered("ua-sim", [
					established(
						evaluation
							? `The effect on returns comes from AI simulation and business data, not from real customers: ${concept.evidenceStatus}`
							: "Evaluate was skipped: the hypothesis hasn't been checked, so there's no estimate of the effect yet.",
					),
				]),
				...numbered("ua-eval", unknown.map((a) => established(`${a.text} ${a.evidence}`))),
				...content.assumptions,
			],
			question: numbered("oq", concept.openQuestions.map(established)),
			"real-users": numbered("ru", concept.realPeople.map(established)),
		},
		success: {
			target: numbered(
				"sc",
				concept.success.filter((line) => /^(Main measure|Target|Also watching|Must not get worse):/.test(line)).map(established),
			),
			projection: numbered(
				"sp",
				(evaluation?.measures ?? []).map((m) => established(`${m.name}: ${m.estimate.toLowerCase()}${m.status ? ` (${m.status})` : ""}. From ${inSentence(m.method)}: a projection, not a measured result.`)),
			),
			measured: [],
		},
		references: [
			{ id: "prototype", label: "Prototype", detail: `${path.name}, version ${version}, published ${dateOf(publishedAt)}`, href: links.prototype },
			{ id: "specs", label: "Product specifications", detail: `The idea for review, version ${version}`, href: links.specs },
			...(evaluation
				? [{ id: "evaluation", label: "Evaluation report", detail: `Run on prototype version ${evaluation.version}${main ? `: ${main.estimate.toLowerCase()} "doesn't fit" returns, simulated` : ""}`, href: links.evaluation }]
				: []),
			{ id: "assessment", label: "Team assessment", detail: `${assessed} of ${reviewers.length} assessments, version ${version}`, href: links.assessment },
			{ id: "idea", label: "Idea in Sparks", detail: idea, href: links.idea },
		],
	};
}
