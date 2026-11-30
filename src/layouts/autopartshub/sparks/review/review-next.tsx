import * as React from "react";
import { ChevronDown, ChevronUp, CircleAlert, CircleCheck, ExternalLink, Pencil } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { Button } from "@/components/buttons/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/data-display/avatar";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { Checkbox } from "@/components/forms/checkbox";
import { CircleCheckSolid } from "@/components/overlays/comment-thread";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/overlays/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/overlays/tooltip";
import { Typography } from "@/components/typography/typography";
import { expandVariants, fadeVariants, iconSwapReducedVariants, iconSwapVariants, revealVariants, useExpandClip, useMotionPreference } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { publishedFormat } from "../shared/versions-menu";

/*
 * Review's next step, at the top of the idea for review (prds/sparks-review.md, "Review's screen"): what Dana does there,
 * one thing at a time, since Review has no conversation: checking it before publishing, the reviews and what Sparks
 * would change, her recommendation, the decision. Only she sees it: the teams get the idea under it.
 */

/** One line of Sparks's check before an advanced idea goes to the team who builds it, with a fix when it isn't done. */
type ReadyCheck = { label: string; done: boolean; fix?: string };

/**
 * Something the team who builds it flagged as unclear once it advanced (prds/sparks-review.md, "Something unclear after
 * it advances"): who, what they asked, the acceptance criterion as it is, and the clarification Sparks proposes, hers
 * to edit, make or leave for now. Nothing changes until she makes it.
 */
type BuildFlag = {
	/** "Jordan Lee, from your product team". */
	who: string;
	text: string;
	criterion: string;
	suggestion: string;
	/** Where Sparks took the clarification from. */
	why: string;
	edited: boolean;
	onChange: (text: string) => void;
	onMake: () => void;
	onSkip: () => void;
	/** What she did with it. */
	outcome?: "made" | "skipped";
};

/**
 * The development handoff of an advanced idea (prds/sparks-development-handoff.md): "Development handoff" opens the
 * dialog with Sparks's draft of a Jira story (`DevelopmentHandoffDialog`); once it's created, the story's key and "View
 * in Jira" take its place, the same on the card and in Review status. One story per published version: a version
 * already handed off shows its story, never the button again.
 */
type DevelopmentHandoff = {
	/** The published version it hands off: the one the teams assessed. */
	version: number;
	/** Once created: the story's key ("ECOM-1284"), where it is in Jira, its project, and the version it came from. */
	created?: { key: string; url: string; project: string; version: number };
	onOpen: () => void;
};

/** "View in Jira": the story, in a new tab. Outlined, as the step's other buttons. */
function ViewInJira({ url }: { url: string }) {
	return (
		<Button variant='outline' asChild>
			<a href={url} target='_blank' rel='noreferrer'>
				View in Jira
				<ExternalLink aria-hidden data-icon='inline-end' />
				<span className='sr-only'> (opens in a new tab)</span>
			</a>
		</Button>
	);
}

/**
 * One change Sparks proposes after the reviews: its `id` (which change, for `onMake`), what it is ("Update the prototype"),
 * then what it does and where it shows.
 */
type ReviewProposal = { id: string; title: string; detail: string };

/** Who her recommendation goes to, the decision owner: their photo (or initials), name, title and team. */
type RecommendationRecipient = { name: string; title: string; team: string; avatarSrc?: string };

/** What Review is waiting for, with what she can do about it. */
type ReviewNext =
	/**
	 * Before publishing: the version that goes out. No box: "Share" and "Publish" in the header are the next step (what's
	 * shared and who it goes to are in "Publish"'s popover).
	 */
	| { kind: "publish"; version: number }
	/**
	 * Published: waiting for the teams' views. Nothing in Review status (the header's "In review" and the team assessment
	 * say it); on the card, what happens once they're all in, so she knows what she's waiting for.
	 */
	| { kind: "in-review"; version: number; owner: string }
	/**
	 * Every view is in: what Sparks would change (how they voted and what they said are on the card and in Review status),
	 * each change with what it does and where it shows. `onSkip`: "Submit for
	 * approval" without the changes: it opens her recommendation (`RecommendationDialog`); nothing changes until she
	 * submits it.
	 */
	| { kind: "reviews"; proposals: ReviewProposal[]; onMake: (ids: string[]) => void; onSkip: () => void }
	/**
	 * Sparks's changes are made: she asks for a decision when she's ready. `done`: what "Make these changes" did.
	 * `onDraft`: "Submit for approval", which opens her recommendation, as `onSkip` does.
	 */
	| { kind: "ask"; done?: string; stale?: { seen: number; now: number }; owner: string; onDraft: () => void }
	/**
	 * Submitted, waiting for the decision: when it was sent (`submittedAt`, ISO), and a reminder to the decision owner
	 * (`onRemind`; `remindedAt`, the latest).
	 */
	| { kind: "waiting"; owner: string; submittedAt?: string; remindedAt?: string; onRemind?: () => void }
	| {
			kind: "decided";
			decision: "advance" | "iterate-validate" | "iterate-choice";
			owner: string;
			reason: string;
			/** Who Sparks would share an advanced idea with, in a sentence. */
			departments: string;
			/** Her product team, who builds it: suggested first. */
			team: string;
			/** Advanced: Sparks's check that it's ready to build (prds/sparks-review.md, "Ready to build"). */
			ready?: ReadyCheck[];
			/** Advanced and shared: something the team who builds it flagged as unclear, with Sparks's fix. */
			flag?: BuildFlag;
			/** Advanced: the development handoff, a Jira story for the team who builds it. */
			handoff?: DevelopmentHandoff;
			/** Advanced: Sparks has shared it with her product team and the reviewers' teams, and told them of the decision. */
			shared: boolean;
			onEvaluate: () => void;
			onBackToChoice: () => void;
	  };

/**
 * Sparks's check before the team builds it: each line done (a check) or not (with its fix). None of them stops her from
 * sharing it; the team sees the same lines. Shared with `PublishedIdea`'s advanced view.
 */
function ReadyToBuild({ checks, title = "Before your team builds it" }: { checks: ReadyCheck[]; title?: string }) {
	return (
		<div className='flex flex-col gap-2'>
			<p className='text-base font-medium text-foreground'>{title}</p>
			<ul className='flex flex-col gap-2'>
				{checks.map((check) => (
					<li key={check.label} className='flex items-start gap-2 text-base'>
						{check.done ? (
							<CircleCheck aria-hidden className='mt-0.5 size-4 shrink-0 text-success' />
						) : (
							<CircleAlert aria-hidden className='mt-0.5 size-4 shrink-0 text-warning' />
						)}
						<span className='flex flex-col gap-0.5'>
							<span className='text-foreground'>
								<span className='sr-only'>{check.done ? "Done: " : "Still open: "}</span>
								{check.label}
							</span>
							{check.fix ? <span className='text-sm text-muted-foreground'>{check.fix}</span> : null}
						</span>
					</li>
				))}
			</ul>
		</div>
	);
}

/** Something flagged as unclear after it advanced, and Sparks's fix: make it, edit it first, or leave it for now. */
function BuildFlagFix({ flag }: { flag: BuildFlag }) {
	const first = flag.who.split(" ")[0];
	return (
		<div className='flex flex-col gap-3 border-t border-border pt-3'>
			<Title>{flag.who} flagged something as unclear</Title>
			<p className='text-base text-foreground'>"{flag.text}"</p>
			<p className={note}>On the acceptance criterion: "{flag.criterion}"</p>
			{flag.outcome === "made" ? (
				<p className='text-base text-foreground'>
					Done. It now reads: "{flag.suggestion}" {first} sees it's been addressed, and how, and everyone it's shared with sees the new wording.
				</p>
			) : flag.outcome === "skipped" ? (
				<p className='text-base text-foreground'>Okay. It stays in Comments, flagged as unclear, until you answer it.</p>
			) : (
				<>
					<p className='text-base font-medium text-foreground'>I'd say it this way:</p>
					<EditableDraft label='Acceptance criterion' text={flag.suggestion} onChange={flag.onChange} />
					<p className={note}>{flag.edited ? "Edited by you." : flag.why} It changes this criterion only; nothing else in the idea changes.</p>
					<div className='flex flex-wrap gap-2'>
						<NextButton onClick={flag.onMake}>Make the change</NextButton>
						<NextButton onClick={flag.onSkip}>Not now</NextButton>
					</div>
				</>
			)}
		</div>
	);
}

/**
 * The development handoff, after it's advanced: what Sparks drafts and "Development handoff", which opens it to check
 * before it's created; then the story that was created. Creating it never says development has started.
 */
function HandoffStep({ handoff, team }: { handoff: DevelopmentHandoff; team: string }) {
	const { created } = handoff;
	if (created)
		return (
			<div className='flex flex-col gap-3'>
				<div className='flex flex-col gap-1'>
					<p className='flex items-start gap-2 text-base text-foreground'>
						<CircleCheck aria-hidden className='mt-1 size-4 shrink-0 text-success' />
						<span>
							Its story is in Jira for your team to plan: <span className='font-semibold'>{created.key}</span>, in {created.project}, from version {created.version}.
						</span>
					</p>
					<p className={cn(note, "ps-6")}>Changes you make to the idea here don't update the story.</p>
				</div>
				<div>
					<ViewInJira url={created.url} />
				</div>
			</div>
		);
	return (
		<div className='flex flex-col gap-3'>
			<p className='text-base text-foreground'>
				Ready to hand it to development? Sparks drafts one Jira story from version {handoff.version} for {team}, with its requirements, acceptance criteria and
				links back to this idea. You check and refine it before it's created.
			</p>
			<div>
				<Button variant='neutral' onClick={handoff.onOpen}>
					Development handoff
				</Button>
			</div>
		</div>
	);
}

/** The same button for everything she can do here: outlined, 36px (the step's dark one is "Publish", in the header). */
function NextButton(props: React.ComponentProps<typeof Button>) {
	return <Button variant='outline' {...props} />;
}

function Title({ children }: { children: React.ReactNode }) {
	return (
		<Typography as='h3' size='lg' weight='semibold' className='text-foreground-prominent'>
			{children}
		</Typography>
	);
}

/** Her words, as Sparks drafted them: a pen opens the field (Enter saves, Shift+Enter adds a line, Esc cancels). */
function EditableDraft({ label, text, onChange }: { label: string; text: string; onChange: (text: string) => void }) {
	const [value, setValue] = React.useState<string>();
	const penRef = React.useRef<HTMLButtonElement>(null);
	const close = (save?: boolean) => {
		if (save && value?.trim()) onChange(value.trim());
		setValue(undefined);
		requestAnimationFrame(() => penRef.current?.focus());
	};
	if (value === undefined)
		return (
			<div className='flex items-start gap-2'>
				<p className='min-w-0 flex-1 text-base whitespace-pre-line text-foreground'>{text}</p>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							ref={penRef}
							variant='ghost'
							size='icon'
							aria-label={`Edit ${label.toLowerCase()}`}
							className='-mt-2 shrink-0 text-icon [&_svg]:size-[18px]'
							onClick={() => setValue(text)}
						>
							<Pencil aria-hidden />
						</Button>
					</TooltipTrigger>
					<TooltipContent side='bottom' sideOffset={6}>
						Edit
					</TooltipContent>
				</Tooltip>
			</div>
		);
	return (
		<div className='flex flex-col gap-2'>
			<textarea
				aria-label={label}
				value={value}
				autoFocus
				// The caret at the end, to go on from what's there.
				onFocus={(event) => event.currentTarget.setSelectionRange(event.currentTarget.value.length, event.currentTarget.value.length)}
				rows={Math.max(3, Math.ceil(value.length / 70))}
				onChange={(event) => setValue(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Escape") close();
					if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
						event.preventDefault();
						close(true);
					}
				}}
				className='w-full resize-none rounded-input border border-border bg-background px-[11px] py-[7px] text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'
			/>
			<div className='flex justify-end gap-2'>
				<NextButton onClick={() => close()}>Cancel</NextButton>
				<NextButton onClick={() => close(true)}>Save</NextButton>
			</div>
		</div>
	);
}

const note = "text-sm text-muted-foreground";
const list = "flex list-disc flex-col gap-1 ps-6 text-base text-foreground";

/** One next step, with no box around it (a part of the tab, a line under it, as the idea's parts): it comes in (Reveal) as Review moves on, and is announced. */
function ReviewNextStep({ next, className }: { next: ReviewNext; className?: string }) {
	const { prefersReducedMotion } = useMotionPreference();
	const [first] = React.useState(next.kind);
	// The button she used went with its step: focus stays here, on the new one.
	const ref = React.useRef<HTMLElement>(null);
	React.useEffect(() => {
		if (next.kind !== first && document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
	}, [next.kind, first]);
	const body = (() => {
		switch (next.kind) {
			case "publish":
			case "in-review":
				return null;
			case "reviews":
				// Sparks's changes open in the team assessment card itself ("See what Sparks would change", `ReviewNextOnCard`),
				// not here: one place for them.
				return null;
			case "ask":
				return (
					<>
						<Title>Ready to ask for a decision?</Title>
						{next.done ? <p className='text-base text-foreground'>{next.done}</p> : null}
						{next.stale ? (
							<p className='text-base text-foreground'>
								The teams still see version {next.stale.seen}. Select "Publish update" when you want them to see version {next.stale.now}.
							</p>
						) : null}
						<p className='text-base text-foreground'>
							Sparks drafts your recommendation for {next.owner}. Or keep working, publish updates as you go, and ask when you're ready.
						</p>
						<div>
							<Button variant='neutral' onClick={next.onDraft}>
								Submit for approval
							</Button>
						</div>
					</>
				);
			case "waiting":
				// No section of its own: the alert on the card says who it went to, when, and that the decision shows there.
				return null;
			case "decided":
				return (
					<>
						<Title>
							{next.decision === "advance"
								? `${next.owner} advanced it`
								: next.decision === "iterate-validate"
									? `${next.owner} asked to iterate`
									: `${next.owner} asked to go back to the choice`}
						</Title>
						<p className='text-base text-foreground'>"{next.reason}"</p>
						{next.decision === "advance" ? (
							<>
								<p className='text-base text-foreground'>
									It's in Decisions, and what you learned is now in Previous experiments, so the next person with a similar idea starts from it.
								</p>
								{next.ready?.length ? <ReadyToBuild checks={next.ready} /> : null}
								{/* Shared by default as it advances: what Sparks did, not a step to take. */}
								{next.shared ? (
									<p className='text-base text-foreground'>
										Sparks shared it with {next.team}, who'll build it, and {next.departments}, without edit rights, and let them know about {next.owner}'s
										decision. It opens for them on what to build, next to the prototype, with the decisions and every reason behind them after it.
									</p>
								) : null}
								{/* After sharing, so the team who builds it is named first; then its story goes where they plan. */}
								{next.handoff ? <HandoffStep handoff={next.handoff} team={next.team} /> : null}
								{next.shared && next.flag ? <BuildFlagFix flag={next.flag} /> : null}
							</>
						) : next.decision === "iterate-validate" ? (
							<>
								<p className='text-base text-foreground'>It's in Decisions. The idea goes back to Evaluate, with that reason first.</p>
								<div>
									<Button variant='neutral' onClick={next.onEvaluate}>
										Evaluate it
									</Button>
								</div>
							</>
						) : (
							<>
								<p className='text-base text-foreground'>
									It's in Decisions. The idea goes back to the choice in Plan, with that reason first. What you learned from this prototype and its evaluation stays
									in your plan.
								</p>
								<div>
									<Button variant='neutral' onClick={next.onBackToChoice}>
										Go back to the choice
									</Button>
								</div>
							</>
						)}
					</>
				);
		}
	})();
	// Nothing to show (still in review, or Sparks's changes, which open in the card): no section, so the list it's in
	// doesn't draw an empty row between two lines.
	if (!body) return null;
	return (
		<section ref={ref} tabIndex={-1} role='status' aria-label='Next step' data-next-step className={cn("outline-none", className)}>
			<motion.div
				key={next.kind}
				variants={prefersReducedMotion ? fadeVariants : revealVariants}
				initial={next.kind === first ? false : "initial"}
				animate='animate'
				className='flex flex-col gap-3'
			>
				{body}
			</motion.div>
		</section>
	);
}

/**
 * Sparks's changes after the reviews, opened in the team assessment card (prds/sparks-review.md, "The Team assessment
 * card"): what the reviews suggest in one muted line, then each change with a checkbox, all checked (what it is, then
 * what it does and where it shows), what the buttons do, then "Make these 3 changes" (following what's checked) and
 * "Submit for approval" (no changes: straight on to her recommendation, on the idea as it stands). Focus goes to the
 * first checkbox as it opens.
 */
function ReviewChanges({
	proposals,
	suggestions,
	onMake,
	onSkip,
}: {
	proposals: ReviewProposal[];
	suggestions?: string[];
	onMake: (ids: string[]) => void;
	onSkip: () => void;
}) {
	const [left, setLeft] = React.useState<string[]>([]);
	const chosen = proposals.map((p) => p.id).filter((id) => !left.includes(id));
	const checkboxId = React.useId();
	const ref = React.useRef<HTMLDivElement>(null);
	React.useEffect(() => {
		const frame = requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[role='checkbox']")?.focus({ preventScroll: true }));
		return () => cancelAnimationFrame(frame);
	}, []);
	const makeLabel = chosen.length === 1 ? "Make this change" : `Make these ${chosen.length} changes`;
	const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
	return (
		<div ref={ref} className='flex flex-col gap-3'>
			{/* What the reviews suggest, in one line: the full list is "Suggestions from the assessments" in Review status. */}
			{suggestions?.length ? (
				<p className={note}>
					From the assessments: {suggestions.map((step) => lowerFirst(step).replace(/\.$/, "")).join("; ")}.
				</p>
			) : null}
			<p className='text-base font-semibold text-foreground'>
				Sparks can make {proposals.length === 1 ? "this change" : `these ${proposals.length} changes`}. Uncheck any you'd rather leave out:
			</p>
			{/* Each change with a checkbox, all checked: Sparks's recommendation is one selection, and she can leave any out.
			    The checkbox's label is the whole change, so selecting the text toggles it too. 14px (sm), the checkbox on its
			    first 20px line. */}
			<ul className='flex flex-col gap-3 text-sm text-foreground'>
				{proposals.map((proposal) => {
					const id = `${checkboxId}-${proposal.id}`;
					const on = !left.includes(proposal.id);
					return (
						<li key={proposal.id} className='flex items-start gap-3'>
							<Checkbox
								id={id}
								checked={on}
								onCheckedChange={(checked) => setLeft((current) => (checked ? current.filter((x) => x !== proposal.id) : [...current, proposal.id]))}
								className='mt-0.5'
							/>
							<label htmlFor={id} className={cn("cursor-pointer", !on && "text-muted-foreground")}>
								<span className='font-semibold'>{proposal.title}.</span> {proposal.detail}
							</label>
						</li>
					);
				})}
			</ul>
			{/* What the buttons do, following what's checked. */}
			<p className={note}>
				{chosen.length === 0
					? 'Nothing selected. "Submit for approval" leaves the idea as it is.'
					: `"${makeLabel}" does ${chosen.length === 1 ? "it" : chosen.length === proposals.length ? "all of them at once" : "the ones checked, at once"}. "Submit for approval" leaves the idea as it is.`}
			</p>
			<div className='flex flex-wrap gap-2'>
				<NextButton disabled={chosen.length === 0} onClick={() => onMake(chosen)}>
					{chosen.length === 0 ? "Make the changes" : makeLabel}
				</NextButton>
				{/* Solid Neutral (dark), as while the changes are closed: the same way on looks the same in both places. */}
				<Button variant='neutral' onClick={onSkip}>
					Submit for approval
				</Button>
			</div>
		</div>
	);
}

/**
 * The next step on the team assessment card (prds/sparks-review.md, "The Team assessment card"), so Dana sees what to do
 * without opening the full report: one sentence and its buttons. A step she can take in one selection runs from here
 * ("Share it with your team", "Development handoff", "Evaluate it"); one she reads or edits first opens its dialog
 * ("Submit for approval": `RecommendationDialog`). While the teams are still assessing it, what happens once they're all in ("Send a reminder" is what she can do then).
 */
function ReviewNextOnCard({
	next,
	suggestions,
}: {
	next: ReviewNext;
	/** What the reviews suggest, for the line above Sparks's changes once they're open. */
	suggestions?: string[];
}) {
	const { prefersReducedMotion } = useMotionPreference();
	// "See what Sparks would change" opens them here, in the card (Expand), on the idea's panel and in Review status alike.
	const [changesOpen, setChangesOpen] = React.useState(false);
	const changesClip = useExpandClip();
	const changesId = React.useId();
	const content = ((): {
		text: React.ReactNode;
		actions: { label: string; onClick?: () => void; href?: string }[];
		muted?: boolean;
		/** The decision: as the card's summary (lg, prominent), after `icon`. */
		lead?: boolean;
		icon?: React.ReactNode;
		/** Under the line, sm muted: e.g. who Sparks told. */
		note?: React.ReactNode;
	} | undefined => {
		switch (next.kind) {
			case "publish":
				return undefined;
			// Still waiting for some: what happens once every assessment is in ("Send a reminder", above, is what she can do now).
			case "in-review":
				return {
					// "ask Morgan Reyes, the product lead for online sales, for a decision": the owner with their title and team, set off by commas.
					text: `Once every assessment is in, Sparks suggests changes from what the team said. Then you can ask ${next.owner}${next.owner.includes(", ") ? "," : ""} for a decision.`,
					actions: [],
					// A note on what's coming, not a step to take: 14px, muted.
					muted: true,
				};
			case "reviews":
				// Both ways on: Sparks's changes ("See what Sparks would change", a link that opens and closes them, below) or
				// straight on ("Submit for approval", below it). Who it goes to is in the dialog's "Send to".
				// The fact, semibold; what she can do, on a second line (14px, regular).
				return { text: "All assessments are complete.", note: "Address the suggested changes or submit the idea as is for approval.", actions: [] };
			case "ask":
				return {
					text: `Ready when you are: Sparks drafts your recommendation for ${next.owner}.`,
					actions: [
						{
							label: "Submit for approval",
							// Sparks drafts it and it opens in its dialog, over the page.
							onClick: next.onDraft,
						},
					],
				};
			case "waiting":
				// Drawn as an info alert, with when it was sent and "Send a reminder" (below).
				return { text: `Sent to ${next.owner} for approval.`, actions: [] };
			case "decided": {
				// The decision reads as the card's summary (lg, prominent), so it's the headline once it's made.
				if (next.decision === "iterate-validate")
					return { lead: true, text: `${next.owner} asked to iterate: "${next.reason}"`, actions: [{ label: "Evaluate it", onClick: next.onEvaluate }] };
				if (next.decision === "iterate-choice")
					return {
						lead: true,
						text: `${next.owner} asked to go back to the choice: "${next.reason}"`,
						actions: [{ label: "Go back to the choice", onClick: next.onBackToChoice }],
					};
				const created = next.handoff?.created;
				return {
					lead: true,
					// Solid green check (sparks.ds "circle-check" Solid, as a resolved comment's).
					icon: <CircleCheckSolid className='size-5 shrink-0 text-success' />,
					text: `${next.owner} advanced it.`,
					// Shared by default as it advances: no "Share it with your team" step, just what Sparks did.
					note: (
						<>
							{next.shared ? `Sparks shared it with your product team and the reviewers' teams, and let them know about ${next.owner}'s decision.` : null}
							{created ? (
								<>
									{next.shared ? " " : null}
									Its story is in Jira as <span className='font-semibold'>{created.key}</span>.
								</>
							) : null}
						</>
					),
					actions: next.handoff ? [created ? { label: "View in Jira", href: created.url } : { label: "Development handoff", onClick: next.handoff.onOpen }] : [],
				};
			}
		}
	})();
	if (!content) return null;
	// Submitted: an info alert (InlineAlert, as Review's "Evaluate was skipped" warning), blue as the header's "Waiting for
	// a decision" badge (`idea-status.tsx`): who it went to and when, with "Send a reminder"; under it (14px muted, 8px
	// below), that the decision will show here; once she's sent a reminder, when, after that (12px muted, as the team
	// assessment's).
	if (next.kind === "waiting")
		return (
			<div data-slot='review-next-on-card' className='flex flex-col gap-2'>
				<InlineAlert tone='info' action={next.onRemind ? { label: "Send a reminder", onClick: next.onRemind } : undefined}>
					Sent to {next.owner} for approval
					{next.submittedAt ? (
						<>
							{" "}
							on <time dateTime={next.submittedAt}>{publishedFormat.format(new Date(next.submittedAt))}</time>
						</>
					) : null}
					.
				</InlineAlert>
				{/* Under the alert, not in it: the alert is what happened; this is what comes next. */}
				<p className='text-sm text-muted-foreground'>The decision shows here as soon as there's one.</p>
				{next.remindedAt ? (
					<p className='text-xs text-muted-foreground' role='status'>
						Reminder sent on <time dateTime={next.remindedAt}>{publishedFormat.format(new Date(next.remindedAt))}</time>
					</p>
				) : null}
			</div>
		);
	return (
		<div data-slot='review-next-on-card' className='flex flex-col gap-3'>
			{/* With the reviews in, the line is semibold, what she can do is under it (14px, regular), and the link that opens
			    Sparks's changes sits 4px under that, as one unit (the column's 12px taken back). */}
			{/* With the reviews in, the two lines touch (no gap): one statement and its detail. */}
			<div role='status' aria-label='Next step' className={cn("flex flex-col", next.kind === "reviews" ? "gap-0" : "gap-1")}>
				<p
					className={cn(
						content.lead ? "flex items-start gap-2 text-lg text-foreground-prominent" : content.muted ? "text-sm text-muted-foreground" : "text-base text-foreground",
						next.kind === "reviews" && "font-semibold",
					)}
				>
					{/* The icon centered on the first 28px line. */}
					{content.icon ? <span className='flex h-7 items-center'>{content.icon}</span> : null}
					<span>{content.text}</span>
				</p>
				{content.note ? (
				<p className={cn("text-sm", next.kind === "reviews" ? "-mb-2 font-normal text-foreground" : "text-muted-foreground")}>{content.note}</p>
			) : null}
			</div>
			{content.actions.length ? (
				<div className='flex flex-wrap gap-2'>
					{/* The main action (the first) is Solid Neutral, dark, as "Submit for approval" and the header's "Publish"; a
					    second one is outlined. "View in Jira" opens Jira, so it stays outlined. */}
					{content.actions.map((action, index) =>
						action.href ? (
							<ViewInJira key={action.label} url={action.href} />
						) : (
							<Button key={action.label} variant={index === 0 ? "neutral" : "outline"} onClick={action.onClick} disabled={!action.onClick}>
								{action.label}
							</Button>
						),
					)}
				</div>
			) : null}
			{/* "See what Sparks would change": one blue link that opens and closes Sparks's changes, as Share's "View recommended
			    reviewers" (regular weight, the link color, a chevron after it, down while closed, up while open, swapping in
			    place). */}
			{next.kind === "reviews" ? (
				<Button
					variant='link'
					className='h-auto w-fit gap-1.5 p-0 text-base font-normal text-link'
					aria-expanded={changesOpen}
					aria-controls={changesId}
					onClick={() => setChangesOpen((open) => !open)}
				>
					See what Sparks would change
					<span className='relative grid size-4 place-items-center'>
						<AnimatePresence initial={false}>
							<motion.span
								key={changesOpen ? "up" : "down"}
								className='absolute inset-0 grid place-items-center'
								variants={prefersReducedMotion ? iconSwapReducedVariants : iconSwapVariants}
								initial='hidden'
								animate='shown'
								exit='hidden'
							>
								{changesOpen ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
							</motion.span>
						</AnimatePresence>
					</span>
				</Button>
			) : null}
			{/* The way on without changing anything, while the changes are closed: Button Solid · Neutral (dark), as the
			    header's "Publish", 12px under the link. It names where it leads, not what it skips (the decision owner's
			    answer is still Advance, Iterate or Stop): Sparks drafts her
			    recommendation and opens it in its dialog, as "Submit for approval" does once the changes are made;
			    nothing is sent until she submits it. Open, the same choice is beside "Make these 3 changes". */}
			<AnimatePresence initial={false}>
				{next.kind === "reviews" && !changesOpen ? (
					<motion.div key='continue' variants={fadeVariants} initial='initial' animate='animate' exit='exit'>
						<Button variant='neutral' onClick={next.onSkip}>
							Submit for approval
						</Button>
					</motion.div>
				) : null}
			</AnimatePresence>
			{/* Sparks's changes, opened in place with Expand, and closed the same way. */}
			<AnimatePresence initial={false}>
				{next.kind === "reviews" && changesOpen ? (
					<motion.div
						key='changes'
						id={changesId}
						{...(prefersReducedMotion ? {} : changesClip)}
						variants={prefersReducedMotion ? fadeVariants : expandVariants}
						initial='initial'
						animate='animate'
						exit='exit'
					>
						<ReviewChanges
							proposals={next.proposals}
							suggestions={suggestions}
							onMake={next.onMake}
							onSkip={next.onSkip}
						/>
					</motion.div>
				) : null}
			</AnimatePresence>
		</div>
	);
}


/**
 * "Your recommendation", in a dialog over the page (prds/sparks-review.md, "Review's screen"), from "Submit for
 * approval": what goes with it, then "Send to" (the decision owner, as a person in Share's lists), Sparks's draft in a
 * field ("Message"), to change as she likes, and how much is still open. Nothing changes until she submits it:
 * "Submit recommendation" (Button `neutral`, as the reviewer's "Submit assessment") sends what's in the field
 * (`onSubmit`); "Cancel" or closing it leaves Review as it was, and opening it again starts from Sparks's draft. Built as
 * the reviewer's "Your assessment" dialog (`PublishedIdea`).
 */
/** The window's height the recommendation dialog leaves free above and below it, together (32px each side), as its message grows. */
const windowSpace = 64;

function RecommendationDialog({
	open,
	onOpenChange,
	text,
	recipient,
	issues,
	onSubmit,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Sparks's draft. */
	text: string;
	recipient: RecommendationRecipient;
	/** How many known issues and gaps are still open, listed for the decision owner. */
	issues: number;
	/** Her recommendation as sent, and whether she changed Sparks's draft. */
	onSubmit: (text: string, edited: boolean) => void;
}) {
	const [draft, setDraft] = React.useState(text);
	// Each time it opens: Sparks's draft.
	React.useEffect(() => {
		if (open) setDraft(text);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [open]);
	const fieldId = React.useId();
	// The message is as tall as its text, all of it (at least 3 lines), as long as the dialog keeps 32px of the window
	// free above it and 32px below it (`windowSpace`, both sides together; centered); past that the field stops and
	// scrolls. Measured as the field appears (the dialog's content mounts after `open` changes, so `open` alone is too
	// early), on every change, and when the window resizes (the lines rewrap, the room changes). On a window too short
	// for that, it keeps its 3 lines and the space shrinks.
	const fieldRef = React.useRef<HTMLTextAreaElement | null>(null);
	const fit = React.useCallback(() => {
		const field = fieldRef.current;
		const dialog = field?.closest<HTMLElement>("[role='dialog']");
		if (!field || !dialog) return;
		const style = getComputedStyle(field);
		const frame = field.offsetHeight - field.clientHeight + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
		const minimum = parseFloat(style.lineHeight) * 3 + frame;
		// The rest of the dialog: everything but the field.
		const rest = dialog.offsetHeight - field.offsetHeight;
		field.style.height = "auto";
		const content = field.scrollHeight + field.offsetHeight - field.clientHeight;
		const room = Math.max(minimum, window.innerHeight - windowSpace - rest);
		field.style.height = `${Math.min(content, room)}px`;
	}, []);
	const attachField = React.useCallback(
		(field: HTMLTextAreaElement | null) => {
			fieldRef.current = field;
			fit();
		},
		[fit],
	);
	React.useLayoutEffect(fit, [fit, draft, open]);
	React.useEffect(() => {
		window.addEventListener("resize", fit);
		return () => window.removeEventListener("resize", fit);
	}, [fit]);
	const changed = draft.trim() !== text;
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className='flex flex-col gap-5 p-6 sm:max-w-[640px]'>
				<DialogHeader className='gap-1 text-start'>
					<DialogTitle className='text-xl font-bold text-foreground-prominent'>Your recommendation</DialogTitle>
					<DialogDescription className='text-base text-foreground'>Sparks sends it with the idea and the team&apos;s assessments.</DialogDescription>
				</DialogHeader>
				{/* Who it goes to: "Send to" (14px regular, foreground, as "Message"), 6px above the person, as in Share's lists
				    (32px avatar, "title · team" xs muted) with the name at 16px (base semibold), 8px after the avatar. */}
				<div className='flex flex-col gap-1.5'>
					<p className='text-sm text-foreground'>Send to</p>
					<div className='flex min-w-0 items-center gap-2'>
						<Avatar className='shrink-0'>
							{recipient.avatarSrc ? <AvatarImage src={recipient.avatarSrc} alt='' /> : null}
							<AvatarFallback>
								{recipient.name
									.split(/\s+/)
									.map((word) => word.charAt(0))
									.slice(0, 2)
									.join("")
									.toUpperCase()}
							</AvatarFallback>
						</Avatar>
						<div className='flex min-w-0 flex-col'>
							<span className='truncate text-base font-semibold text-foreground'>{recipient.name}</span>
							<span className='truncate text-xs text-muted-foreground'>
								{recipient.title} · {recipient.team}
							</span>
						</div>
					</div>
				</div>
				<form
					className='flex flex-col gap-6'
					onSubmit={(event) => {
						event.preventDefault();
						if (!draft.trim()) return;
						onOpenChange(false);
						onSubmit(draft.trim(), changed);
					}}
				>
					{/* The draft (label sm medium, 8px above the field), then whose words they are and what's still open. */}
					<div className='flex flex-col gap-2'>
						<label htmlFor={fieldId} className='w-fit text-sm text-foreground'>
							Message
						</label>
						{/* Its height is set by `fit` (above): its text's, within the room the window leaves. */}
						<textarea
							ref={attachField}
							id={fieldId}
							rows={3}
							value={draft}
							onChange={(event) => setDraft(event.target.value)}
							className='w-full resize-none overflow-y-auto rounded-lg border border-border bg-background px-3 py-2 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50'
						/>
						<p className={note}>
							{changed ? "Edited by you." : "Drafted by Sparks. It's yours: change it if you'd say it differently."} Still open, and
							listed for them: {issues} known issues and gaps.
						</p>
					</div>
					<div className='flex justify-end gap-2'>
						<Button type='button' variant='outline' onClick={() => onOpenChange(false)}>
							Cancel
						</Button>
						<Button type='submit' variant='neutral' disabled={!draft.trim()}>
							Submit recommendation
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}

export { ReadyToBuild, RecommendationDialog, type RecommendationRecipient, ReviewNextOnCard, ReviewNextStep, type BuildFlag, type DevelopmentHandoff, type ReadyCheck, type ReviewNext, type ReviewProposal };
