import type { SparksReply } from "../workspace/workspace";
import type { PrototypeContents } from "./direction-prototypes";
import type { FitCheckChanges } from "./fit-check-prototype";
import { sampleFixNext } from "./sample-fix";

/*
 * The Prototype step for "Wrong-part returns" (prds/sparks-prototype.md): Sparks builds the chosen direction screen by
 * screen, then introduces it and asks if it's ready to be put through its paces. What the AI would supply.
 */

/**
 * Before the screens, and after them: the same for every direction. The second one is the live app the prototype starts
 * from (prds/sparks-plan-problem.md, "The live app"), or, for a new app, similar ones.
 */
const buildStart = ["Reading your plan", "Checking the app as it's live today", "Picking parts from AutoParts Co.'s design system", "Making up sample vehicles and parts"];
const buildEnd = ["Checking it on a phone and a desktop", "Checking it against the design system"];

/** Everything Sparks does to build a prototype, in order: getting ready, each screen (`screens`), then the checks. */
export const sampleBuildSteps = (screens: string[], newApp = false) => [
	...buildStart.map((step, index) => (newApp && index === 1 ? "Looking at similar AutoParts Co. apps" : step)),
	...screens.map((screen) => `Building ${screen}`),
	...buildEnd,
];

/** The screen being built at a step (the last one stays for the checks), or none before the first; and how many are built. */
export function sampleBuildScreen(screens: string[], step: number) {
	const screen = step - buildStart.length;
	return { screen: screen < 0 ? undefined : Math.min(screen, screens.length - 1), readyScreens: Math.min(Math.max(screen, 0), screens.length) };
}

/** How long a step takes in the demo, in milliseconds, a little more or less each time: a screen takes longer (its assembling is about 2.5 seconds). */
export function sampleBuildStepMs(screens: string[], step: number) {
	const onScreen = step >= buildStart.length && step < buildStart.length + screens.length;
	return Math.round((onScreen ? 2700 : 1000) * (1 + Math.random() * 0.3));
}

/** Sparks's progress as it builds (`step`: how many steps are finished), with one status for each stage. */
export function sampleBuildProgress(screens: string[], step: number, seconds = 18, newApp = false) {
	const steps = sampleBuildSteps(screens, newApp);
	return {
		status:
			step < buildStart.length
				? "Popping the hood on your plan…"
				: step < buildStart.length + screens.length
					? "Assembling your prototype…"
					: "Taking it for a test drive…",
		steps: steps.slice(0, step + 1),
		done: step >= steps.length,
		doneLabel: `Built in ${seconds}s`,
	};
}

/**
 * Sparks builds a direction (Plan's pick, or another path): only its progress, step by step, until it's done; then
 * `samplePrototypeReadyReply` says what it built (prds/sparks-prototype.md, "Building it"). The id carries the direction.
 */
export function samplePrototypeBuildingReply(directionId: string, screens: string[], step = 0, newApp = false): SparksReply {
	return {
		id: `prototype-building-${directionId}`,
		from: "sparks",
		parts: [{ kind: "progress", ...sampleBuildProgress(screens, step, undefined, newApp), startedAt: Date.now() }],
	};
}

/** The answers to the question that finishes the step. */
export const samplePrototypeReadyReplies = ["Yes, evaluate it", "Go to Review instead"];

/** Where to start in each direction's prototype, and what's pretend. */
const readyIntros: Record<string, string> = {
	"fit-check":
		'Start with the customer\'s phone: add a vehicle with its VIN, a past invoice or its details, then open a few parts and see which fit. Placing an order is pretend; nothing leaves the prototype.',
	"flag-returns":
		"Start with the search results on the customer's phone: two parts carry the flag. Open one to see how often it comes back, check its fit list, and add it to the cart. Placing an order is pretend; nothing leaves the prototype.",
	"checkout-check":
		'Start on the customer\'s phone: add a few parts, including the FL-400S oil filter, and go to checkout. Pick the vehicle, and see what doesn\'t fit and the swap. Placing an order is pretend.',
	"fit-data":
		'Start with the walkthrough, then try each piece: the return screen at the counter ("Store staff"), the weekly list ("Catalog team") and the fit list customers see ("Customer"). Nothing is noted or fixed for real.',
};

/** What Sparks built, when it isn't only screens: what it is and why. */
const builtNotes: Record<string, string> = {
	"fit-data":
		"This direction is mostly a new routine for stores and the catalog team, so I built the screens it uses and a walkthrough of how it fits together.",
};

/** "a, b and c". */
const inWords = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

/**
 * Built: what Sparks built (the direction, then each audience's screens), where to start and what's pretend, then the
 * question that finishes the step. `newPath`: another path, beside the first. `fixNext`: it was built to fix a finding
 * on another path ("Fix in the prototype" on a finding whose fix is another direction), and that path has another
 * finding the prototype can fix: "Fix finding {n} next" takes her back there, to its plan, as after any fix.
 */
export function samplePrototypeReadyReply(
	direction: { id: string; name: string; idea: string },
	contents: PrototypeContents[],
	newPath = false,
	fixNext?: { number: number; path: string },
): SparksReply {
	const idea = direction.idea.charAt(0).toLowerCase() + direction.idea.slice(1);
	const opening = newPath
		? `Done. "${direction.name}" is a new path in your plan, and its prototype is ready. Your other path stays as it was; switch between them at the top of the prototype.`
		: "Done. Your plan is finished, and your prototype is ready.";
	const screens = contents
		.map((group) => `- **${group.audience} (${group.device}):** ${inWords(group.screens.map((screen) => screen.name))}.`)
		.join("\n");
	const note = builtNotes[direction.id] ? `${builtNotes[direction.id]}\n\n` : "";
	return {
		id: "prototype-ready",
		from: "sparks",
		parts: [
			{
				kind: "text",
				text: `${opening}\n\n**Here's what I built:**\n\n**${direction.name}:** ${idea}\n\n${note}${screens}\n\n${readyIntros[direction.id] ?? readyIntros["fit-check"]}\n\n**Ready for me to put it through its paces?**\n\nIn Evaluate, AI agents with the profiles of different people who'd use it will try it in realistic scenarios, and I'll check it against AutoParts Co.'s data. Try it first if you like, and tell me what to change, or point at something.${fixNext ? `\n\nOr I can fix finding ${fixNext.number} on "${fixNext.path}" next.` : ""}`,
			},
		],
		quickReplies: fixNext ? [samplePrototypeReadyReplies[0], sampleFixNext(fixNext.number), ...samplePrototypeReadyReplies.slice(1)] : samplePrototypeReadyReplies,
	};
}

/** "Yes, evaluate it" or "Go to Review instead": the prototype is in the concept. Evaluate and Review aren't built yet. */
export function samplePrototypeDoneReply(answer: string): SparksReply {
	return {
		id: "prototype-done",
		from: "sparks",
		parts: [
			{
				kind: "text",
				text:
					answer === "Go to Review instead"
						? "Done. The prototype is in your plan, and we'll skip Evaluate.\n\n**Next, Review.**\n\nI'll put the idea together for others to see."
						: "Done. The prototype is in your plan.\n\n**Next, Evaluate.**\n\nI'll work it through realistic scenarios and tell you what holds up.",
			},
		],
	};
}


/*
 * Changing it (prds/sparks-prototype.md, "Changing it"): what she asks for, in words or pointing at an element, and how
 * Sparks answers. The demo recognizes the changes below; the live AI would understand any.
 */

/** A change asked for in the conversation. */
/** A change asked for in words that only one direction's prototype has: the flag it sets, what Sparks says, the version. */
type DirectionChange = { change: keyof FitCheckChanges; test: RegExp; summary: string; version: string };

/** The changes in words each newer prototype understands (prds/sparks-prototype.md, "Changing it"). */
const directionChanges: Record<string, DirectionChange[]> = {
	"flag-returns": [
		{
			change: "flagRate",
			test: /how often|return rate|show the rate|how many (come back|get returned|are returned)|numbers? (in|on) the (search|results)/,
			summary: "search results say how often a flagged part comes back, under the flag",
			version: "How often it comes back, in search results",
		},
		{
			change: "fitListOpen",
			test: /fit list.*(right away|open|without (a )?(click|tap)|always|straight away|by default)|(open|show|expand).*fit list/,
			summary: "the part page shows the fit list right away, without a tap",
			version: "Fit list open on the part page",
		},
	],
	"checkout-check": [
		{
			change: "explainFit",
			test: /why (it|a part|the part) (doesn'?t|does not) fit|explain|which vehicles? it (does )?fits?|say why|tell (them|customers) why/,
			summary: "a part that doesn't fit says which vehicles it does fit",
			version: "Why it doesn't fit, with the vehicles it fits",
		},
		{
			change: "swapPriceDiff",
			test: /price difference|difference in price|how much more|cost difference|price change|extra cost/,
			summary: 'the swap shows the price difference, like "+$0.50"',
			version: "Price difference on the swap",
		},
	],
	"fit-data": [
		{
			change: "weeklyByCount",
			test: /most (often )?returned|most common|how often|by count|by (the )?number|most returns|sort.*(often|count|returns)/,
			summary: "the weekly list puts the most-returned parts first, one row per part",
			version: "Weekly list by most returned",
		},
		{
			change: "customerReport",
			test: /(customers?|people|shoppers?|buyers?).*(report|tell us|flag|say|let us know)|report (a |the )?wrong|wrong fit/,
			summary: "the fit list lets customers say it's wrong for their vehicle; in the routine, what they send joins the weekly list",
			version: "Customers can report a wrong fit",
		},
	],
};

/** The directions whose prototype has the fit message ("name the vehicle first"), and the one with product pages (stock). */
const withFitMessage = ["fit-check", "checkout-check"];

export type PrototypeIntent =
	| { kind: "direction-change"; change: keyof FitCheckChanges; summary: string; version: string }
	| { kind: "vehicle-first" }
	| { kind: "no-fit-message" }
	| { kind: "live-stock" }
	| { kind: "light-text" }
	| { kind: "beyond" }
	| { kind: "choice" }
	| { kind: "restore" }
	| { kind: "real-data" }
	| { kind: "share" }
	| { kind: "unknown" };

/** What she asked for in words, for the direction being prototyped: a change it understands, or what it can't do. */
export function samplePrototypeIntent(text: string, directionId = "fit-check"): PrototypeIntent {
	const t = text.toLowerCase();
	const own = directionChanges[directionId]?.find((c) => c.test.test(t));
	if (own) return { kind: "direction-change", change: own.change, summary: own.summary, version: own.version };
	if (/vehicle first|name the vehicle|names the vehicle|car first/.test(t)) return withFitMessage.includes(directionId) ? { kind: "vehicle-first" } : { kind: "no-fit-message" };
	if (/stock|availab|nearest store|in store/.test(t)) return directionId === "fit-check" ? { kind: "live-stock" } : { kind: "unknown" };
	if (/(light|lighter|pale)\s*(gray|grey)|gray text|grey text/.test(t)) return { kind: "light-text" };
	if (/install|book|appointment|delivery|financ/.test(t)) return { kind: "beyond" };
	if (/back to the (choice|directions)|(another|a different|the other|other) (direction|option|idea)|change (the )?direction|choose again|pick again|switch direction/.test(t))
		return { kind: "choice" };
	if (/go back|undo|how it was|previous version|restore|revert/.test(t)) return { kind: "restore" };
	if (/real (customer|data|vehicle|order)/.test(t)) return { kind: "real-data" };
	if (/send|share|manager|show (it )?to/.test(t)) return { kind: "share" };
	return { kind: "unknown" };
}

/** A change to the element she pointed at. */
export type ElementIntent = { kind: "larger" } | { kind: "rename"; text: string } | { kind: "light-text" } | { kind: "unknown" };

export function sampleElementIntent(text: string): ElementIntent {
	const quoted = text.match(/["“']([^"”']+)["”']/);
	if (quoted) return { kind: "rename", text: quoted[1] };
	const t = text.toLowerCase();
	const named = t.match(/(?:call it|say|rename it to|change it to)\s+(.+)$/);
	if (named) return { kind: "rename", text: text.slice(text.length - named[1].length).replace(/[.!]$/, "") };
	if (/bigger|larger|too small|more visible|stand out/.test(t)) return { kind: "larger" };
	if (/(light|lighter|pale)\s*(gray|grey)/.test(t)) return { kind: "light-text" };
	return { kind: "unknown" };
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Version names, for what changed (prds/sparks-prototype.md, "Versions"). */
export const sampleVersionNames = {
	first: "First build",
	vehicleFirst: "Fit message names the vehicle first",
	liveStock: "Stock at the nearest store (pretend)",
	lightText: "Light gray text, kept against the design system",
	larger: (element: string) => `${capitalize(element)} made bigger`,
	rename: (element: string, text: string) => `${capitalize(element)} says "${text}"`,
	typed: (before: string, after: string) => `"${after}" instead of "${before}"`,
	restored: (name: string) => `Restored: ${name}`,
};

/** A reply in the Prototype step; the finishing question's answers stay under it. */
function prototypeReply(id: string, text: string, quickReplies = samplePrototypeReadyReplies): SparksReply {
	return { id, from: "sparks", parts: [{ kind: "text", text }], quickReplies };
}

/** Sparks made a change: what it changed, in one line, and the version it saved. */
export const sampleChangeDoneReply = (summary: string, version: number) =>
	prototypeReply("prototype-change", `Done: ${summary}. I've saved it as version ${version}.`);

export const sampleVehicleFirstSummary = 'the fit message names the vehicle first ("2015 Ford F-150: fits")';

export const sampleLiveStockReply = (version: number) =>
	prototypeReply(
		"prototype-change",
		`Done: product pages show stock at the nearest store. It's pretend: AutoParts Co.'s stores don't report stock in real time today (engineering context), so I've added it under "Needs what AutoParts Co. doesn't have yet" for Evaluate and Review. Saved as version ${version}.`,
	);

/** Beyond the chosen direction: not built, and three ways forward. */
export const sampleBeyondReplies = ["Add it to What comes later", "Go back to the choice", "Drop it"];
export const sampleBeyondReply = (direction: string) =>
	prototypeReply(
		"prototype-beyond",
		`That goes beyond "${direction}", so I haven't built it: the prototype gets evaluated against the direction you chose, and adding to it would drift from it without anyone noticing.\n\nI can add it to "What comes later" in your plan, or we can go back to the choice in Plan.`,
		sampleBeyondReplies,
	);
/**
 * What she asked for beyond the direction, in a few words, as it goes under "What comes later" (the idea for review):
 * what the AI would write from her message.
 */
export function sampleLaterItem(request: string): string {
	const t = request.toLowerCase();
	if (/install|appointment|book/.test(t)) return "Booking an installation with the part.";
	if (/delivery/.test(t)) return "Delivery options for the part.";
	if (/financ/.test(t)) return "Paying for the part in installments.";
	const words = request.trim().replace(/^(also|and|please|can you|could you)\s+/i, "").replace(/[.!?]*$/, "");
	return `${words.charAt(0).toUpperCase()}${words.slice(1)}.`;
}

/**
 * "Add it to What comes later" (`item`: what goes there, `sampleLaterItem`) or "Drop it"; "Go back to the choice" reopens
 * the choice in Plan (the stories).
 */
export function sampleBeyondAnswerReply(answer: string, item?: string): SparksReply {
	if (answer === "Add it to What comes later")
		return prototypeReply(
			"prototype-change",
			item
				? `Done. "${item.replace(/\.$/, "")}" is under "What comes later" in your idea, so reviewers see it was left out on purpose.`
				: `Done. It's under "What comes later" in your idea, so reviewers see it.`,
		);
	return prototypeReply("prototype-change", "Okay, I've dropped it.");
}

/** Why she's back at the choice, from Prototype: a request beyond the direction, or asking for another direction. */
export const sampleBackFromPrototype = {
	beyond: (direction: string) => `What you asked for goes beyond "${direction}", so it's worth choosing again with it in mind.`,
	asked: "Whichever you pick next, I'll build it from the start.",
};

/** Against the design system: why, in one sentence, and the closest option. */
export const sampleDesignReplies = ["Use the closest option", "Keep my change"];
export const sampleDesignReply = prototypeReply(
	"prototype-design",
	"Light gray text would be hard to read for many customers: it fails the design system's contrast standard. The closest option that passes is the muted gray it already uses for secondary text. Want to keep that?",
	sampleDesignReplies,
);
export const sampleDesignClosestReply = prototypeReply(
	"prototype-change",
	"Then it stays as it is: the secondary text already uses that muted gray, which passes.",
);
export const sampleDesignKeptReply = (version: number) =>
	prototypeReply(
		"prototype-change",
		`Done: secondary text is light gray. I've recorded it under "Departs from the design system", so the UX team sees it in Review. Saved as version ${version}.`,
	);

export const sampleRestoredReply = (restored: number, name: string, version: number) =>
	prototypeReply(
		"prototype-change",
		`Done: I've brought back version ${restored} ("${name}") as the newest one, version ${version}. Nothing is lost: every earlier version is still under Versions.`,
	);
export const sampleNothingToRestoreReply = prototypeReply(
	"prototype-change",
	"There's nothing to go back to yet: this is the first version.",
);

export const sampleRealDataReply = prototypeReply(
	"prototype-change",
	"Prototypes use made-up data by default, so they're safe to share. I can make the sample data closer to real cases instead: more older vehicles, or more parts with gaps in fit data.",
);

export const sampleShareReply = prototypeReply(
	"prototype-change",
	"Add them with \"Share\": with \"Can view\" or \"Can comment\", they see it once you publish it, in Review. With \"Can edit\", they work on it with you right away.",
);

/** What she can ask for in words, by direction, after a change Sparks can't make. */
const changesInWords: Record<string, string> = {
	"fit-check": "ask me to name the vehicle first in the fit message, or to show stock at the nearest store",
	"flag-returns": "ask me to show how often a part comes back in the search results, or to open the fit list right away on the part page",
	"checkout-check": "ask me to name the vehicle first in the fit message, to explain why a part doesn't fit, or to show the price difference on the swap",
	"fit-data": "ask me to sort the weekly list by the parts returned most often, or to let customers tell us when the fit list is wrong",
};

export const sampleChangeUnknownReplyFor = (directionId = "fit-check") =>
	prototypeReply(
		"prototype-change",
		`I can't make that change in this demo yet. Here's what works: select "Edit element" and tell me what to change about it, type over any heading, ${changesInWords[directionId] ?? changesInWords["fit-check"]}.`,
	);

export const sampleChangeUnknownReply = sampleChangeUnknownReplyFor();

/** "Name the vehicle first" where the prototype has no fit message: why, and what works instead. */
export const sampleNoFitMessageReply = (directionName: string, directionId: string) =>
	prototypeReply(
		"prototype-change",
		`This prototype has no fit message: "${directionName}" doesn't check whether a part fits a vehicle. Here's what works: select "Edit element" and tell me what to change about it, type over any heading, ${changesInWords[directionId] ?? changesInWords["fit-check"]}.`,
	);

export const sampleElementUnknownReply = (element: string) =>
	prototypeReply("prototype-change", `I'm not sure what to change about ${element}. Try "make it bigger", or "call it "…"".`);
