import * as React from "react";
import { CircleAlert, CircleCheck, ExternalLink, Plus, UserRound, X } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/data-display/avatar";

import { Badge } from "@/components/data-display/badge";
import { Button } from "@/components/buttons/button";
import { InlineAlert } from "@/components/feedback/inline-alert";
import { PeopleAvatar } from "@/components/forms/people-list";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/forms/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/overlays/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/overlays/tooltip";
import { Typography } from "@/components/typography/typography";
import { cn } from "@/lib/utils";

import {
	handoffIssueKinds,
	handoffIssueTitles,
	handoffMissing,
	handoffSuccessKinds,
	handoffSuccessTitles,
	inWords,
	type HandoffDraft,
	type HandoffIssueKind,
	type HandoffItem,
	type HandoffRequired,
	type HandoffSubmission,
	type HandoffSuccessKind,
} from "./handoff";
import { jiraIssueTypes, jiraPriorities, type JiraIssueType, type JiraPerson, type JiraPriority, type JiraProject } from "./jira";

/*
 * Development handoff (prds/sparks-development-handoff.md): the Jira story Sparks drafted from an advanced idea, for Dana
 * to check and refine before it's created. A large dialog that reads as a document: a fixed header, the story's fields
 * and sections scrolling under it, a fixed footer with "Cancel" and "Create in Jira". Every line can be edited in place.
 * Presentation only: the draft and where it stands come in through props, and "Create in Jira" calls `onCreate`; the
 * Jira call is `jira.ts`'s (`JiraClient`). Not in Figma yet.
 */

type DevelopmentHandoffDialogProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** Sparks's draft, with her edits: kept by the caller, so closing and reopening keeps them. */
	draft: HandoffDraft;
	onDraftChange: (draft: HandoffDraft) => void;
	submission: HandoffSubmission;
	/** "Create in Jira" (or "Try again" after a failure). Called only with nothing required missing. */
	onCreate: () => void;
	projects: JiraProject[];
	assignees: JiraPerson[];
	/** On the footer's left, when nothing's missing: e.g. that the demo sends nothing to Jira. */
	notice?: React.ReactNode;
};

/** Each list's line, as read out ("Open question 2"), and its "Add" link. */
const issueLabels: Record<HandoffIssueKind, { item: string; add: string }> = {
	confirmed: { item: "Confirmed issue", add: "Add an issue" },
	assumption: { item: "Unvalidated assumption", add: "Add an assumption" },
	question: { item: "Open question", add: "Add a question" },
	"real-users": { item: "To validate with real customers", add: "Add something to validate" },
};
const successLabels: Record<HandoffSuccessKind, { item: string; add: string }> = {
	target: { item: "Target", add: "Add a target" },
	projection: { item: "Simulated projection", add: "Add a projection" },
	measured: { item: "Measured outcome", add: "Add an outcome" },
};

const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** The editable text's look: plain text until hovered (a soft fill) or focused (the field's ring). */
const docText =
	"-mx-2 block w-[calc(100%+1rem)] resize-none overflow-hidden rounded-md border border-transparent bg-transparent px-2 py-1 text-base text-foreground outline-none transition-colors placeholder:text-foreground-subtle hover:bg-background-subtle focus-visible:border-ring focus-visible:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:hover:bg-transparent aria-invalid:border-destructive aria-invalid:ring-destructive/20";

/** A field's look, as the Select trigger beside it: 36px, the input tokens. */
const fieldInput =
	"h-9 w-full rounded-input border border-input bg-transparent px-3 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20";

/** A person in the assignee list: 36px, the item's text taking the row so the title sits on the right. */
const personItem = "h-9 *:[span]:last:min-w-0 *:[span]:last:flex-1";

/** Text that edits in place and grows with what's in it, never scrolling inside itself. */
function DocText({
	value,
	onChange,
	className,
	ref: outerRef,
	...props
}: Omit<React.ComponentProps<"textarea">, "value" | "onChange"> & { value: string; onChange: (value: string) => void }) {
	const ref = React.useRef<HTMLTextAreaElement>(null);
	const fit = React.useCallback(() => {
		const el = ref.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${el.scrollHeight}px`;
	}, []);
	React.useLayoutEffect(fit, [value, fit]);
	// The dialog's width changes with the window: the text wraps again, so the height follows.
	React.useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let width = el.offsetWidth;
		const observer = new ResizeObserver(() => {
			if (el.offsetWidth === width) return;
			width = el.offsetWidth;
			fit();
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [fit]);
	return (
		<textarea
			ref={(el) => {
				ref.current = el;
				if (typeof outerRef === "function") outerRef(el);
				else if (outerRef) (outerRef as React.RefObject<HTMLTextAreaElement | null>).current = el;
			}}
			rows={1}
			value={value}
			onChange={(event) => onChange(event.target.value)}
			className={cn(docText, className)}
			{...props}
		/>
	);
}

/** A section of the story: its title, a line on what it's for, then its content, a line above it. */
function Section({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
	const id = React.useId();
	return (
		<section aria-labelledby={id} className={cn("flex flex-col gap-3 border-t border-border py-6", className)}>
			<div className='flex flex-col gap-1'>
				<Typography as='h3' id={id} size='base' weight='semibold' className='text-foreground-prominent'>
					{title}
				</Typography>
				{hint ? <p className='text-sm text-muted-foreground'>{hint}</p> : null}
			</div>
			{children}
		</section>
	);
}

/** "Required" under a field that's empty, read with it. */
function Required({ id, children }: { id: string; children: React.ReactNode }) {
	return (
		<p id={id} className='flex items-center gap-1.5 text-sm text-destructive'>
			<CircleAlert aria-hidden className='size-3.5 shrink-0' />
			{children}
		</p>
	);
}

let nextItem = 0;

/**
 * A list section, edited in place: each line is its own text; Enter starts a new line after it, Backspace on an empty
 * line removes it. A line Sparks suggested shows "Suggestion" with "Confirm". Remove (×) shows on hover or focus.
 */
function DocList({
	items,
	onChange,
	itemLabel,
	addLabel,
	ordered,
	disabled,
	invalid,
	errorId,
	firstRef,
	empty,
}: {
	items: HandoffItem[];
	onChange: (items: HandoffItem[]) => void;
	/** "Functional requirement": each line's name, numbered ("Functional requirement 2"). */
	itemLabel: string;
	addLabel: string;
	ordered?: boolean;
	disabled?: boolean;
	invalid?: boolean;
	errorId?: string;
	/** The first line (or "Add" when there's none), to focus when it's missing. */
	firstRef?: (el: HTMLElement | null) => void;
	/** Shown, muted, while the list is empty. */
	empty?: string;
}) {
	const refs = React.useRef(new Map<string, HTMLTextAreaElement>());
	const addRef = React.useRef<HTMLButtonElement>(null);
	const [focusId, setFocusId] = React.useState<string | { after: string } | "add">();
	React.useEffect(() => {
		if (!focusId) return;
		if (focusId === "add") addRef.current?.focus();
		else if (typeof focusId === "string") {
			const el = refs.current.get(focusId);
			el?.focus();
			el?.setSelectionRange(el.value.length, el.value.length);
		}
		setFocusId(undefined);
	}, [focusId, items]);
	const insertAfter = (index: number) => {
		const item = { id: `new-${++nextItem}`, text: "" };
		onChange([...items.slice(0, index + 1), item, ...items.slice(index + 1)]);
		setFocusId(item.id);
	};
	const remove = (index: number) => {
		onChange(items.filter((_, i) => i !== index));
		setFocusId(index > 0 ? items[index - 1].id : items[index + 1]?.id ?? "add");
	};
	const update = (index: number, next: Partial<HandoffItem>) => onChange(items.map((item, i) => (i === index ? { ...item, ...next } : item)));
	const List = ordered ? "ol" : "ul";
	return (
		<div className='flex flex-col gap-2'>
			{items.length ? (
				<List className='flex flex-col gap-1'>
					{items.map((item, index) => (
						<li key={item.id} className='group flex items-start gap-2'>
							<span aria-hidden className='w-5 shrink-0 pt-1 text-end text-base text-muted-foreground tabular-nums'>
								{ordered ? `${index + 1}.` : "•"}
							</span>
							<div className='flex min-w-0 flex-1 flex-col gap-1'>
								<DocText
									ref={(el: HTMLTextAreaElement | null) => {
										if (el) refs.current.set(item.id, el);
										else refs.current.delete(item.id);
										if (index === 0) firstRef?.(el);
									}}
									aria-label={`${itemLabel} ${index + 1}${item.suggested ? " (suggestion)" : ""}`}
									aria-invalid={invalid || undefined}
									aria-describedby={invalid ? errorId : undefined}
									value={item.text}
									disabled={disabled}
									onChange={(text) => update(index, { text })}
									onKeyDown={(event) => {
										if (event.nativeEvent.isComposing) return;
										if (event.key === "Enter" && !event.shiftKey) {
											event.preventDefault();
											insertAfter(index);
										}
										if (event.key === "Backspace" && !item.text && items.length > 1) {
											event.preventDefault();
											remove(index);
										}
									}}
								/>
								{item.suggested ? (
									<div className='flex items-center gap-2'>
										<Badge variant='flat' tone='amber' size='xxs'>
											Suggestion
										</Badge>
										<Button
											variant='link'
											size='sm'
											className='h-auto p-0 text-sm font-medium'
											disabled={disabled}
											onClick={() => update(index, { suggested: false })}
										>
											Confirm
											<span className='sr-only'> {`${itemLabel.toLowerCase()} ${index + 1}`}</span>
										</Button>
									</div>
								) : null}
							</div>
							<Tooltip>
								<TooltipTrigger asChild>
									<Button
										variant='ghost'
										size='icon'
										aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
										disabled={disabled}
										onClick={() => remove(index)}
										className='size-8 shrink-0 text-icon-subtle opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 [&_svg]:size-4'
									>
										<X aria-hidden />
									</Button>
								</TooltipTrigger>
								<TooltipContent side='bottom' sideOffset={6}>
									Remove
								</TooltipContent>
							</Tooltip>
						</li>
					))}
				</List>
			) : empty ? (
				<p className='text-base text-muted-foreground'>{empty}</p>
			) : null}
			<Button
				ref={(el: HTMLButtonElement | null) => {
					addRef.current = el;
					if (!items.length) firstRef?.(el);
				}}
				// An outlined button (sm, 32px), 16px under the list (the column's 8px + 8px), so it reads as an action, apart from the items.
				variant='outline'
				size='sm'
				disabled={disabled}
				aria-describedby={invalid && !items.length ? errorId : undefined}
				className='mt-2 w-fit'
				onClick={() => insertAfter(items.length - 1)}
			>
				<Plus aria-hidden data-icon='inline-start' />
				{addLabel}
			</Button>
			{invalid && errorId ? <Required id={errorId}>Add at least one.</Required> : null}
		</div>
	);
}

/** A label over its control. */
function Field({ label, htmlFor, optional, children, className }: { label: string; htmlFor: string; optional?: boolean; children: React.ReactNode; className?: string }) {
	return (
		<div className={cn("flex flex-col gap-1.5", className)}>
			<label htmlFor={htmlFor} className='text-sm font-medium text-foreground'>
				{label}
				{optional ? <span className='font-normal text-muted-foreground'> (optional)</span> : null}
			</label>
			{children}
		</div>
	);
}

/** The created story: its key, summary, project and when, with "View in Jira" and "Done". */
function Created({ submission, onDone }: { submission: Extract<HandoffSubmission, { status: "created" }>; onDone: () => void }) {
	const titleRef = React.useRef<HTMLHeadingElement>(null);
	// It replaces the form: focus goes to its title, so it's read out.
	React.useEffect(() => titleRef.current?.focus(), []);
	const rows: [string, React.ReactNode][] = [
		["Jira issue", <span className='font-semibold'>{submission.issue.key}</span>],
		["Summary", submission.summary],
		["Jira project", submission.project],
		["Created", dateOf(submission.issue.createdAt)],
	];
	return (
		<div className='flex flex-col gap-6 p-6 sm:p-8'>
			<DialogHeader className='gap-2 pe-0 text-start'>
				<CircleCheck aria-hidden className='mb-1 size-8 text-success' />
				<DialogTitle ref={titleRef} tabIndex={-1} className='text-xl font-semibold text-foreground-prominent outline-none'>
					Your story is now in Jira
				</DialogTitle>
				<DialogDescription className='text-base text-foreground'>
					The requirements, acceptance criteria, and prototype references have been added to Jira and are available for your development team.
				</DialogDescription>
			</DialogHeader>
			<dl className='grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3 rounded-lg bg-background-subtle p-5 text-base'>
				{rows.map(([term, value]) => (
					<React.Fragment key={term}>
						<dt className='text-muted-foreground'>{term}</dt>
						<dd className='min-w-0 text-foreground'>{value}</dd>
					</React.Fragment>
				))}
			</dl>
			<p className='text-sm text-muted-foreground'>
				It links to version {submission.version} of the idea and its prototype. Changes you make in Sparks from now on don't update it; your team plans and builds it from
				Jira.
			</p>
			<div className='flex flex-col-reverse gap-2 sm:flex-row sm:justify-end'>
				<Button variant='outline' onClick={onDone}>
					Done
				</Button>
				<Button variant='neutral' asChild>
					<a href={submission.issue.url} target='_blank' rel='noreferrer'>
						View in Jira
						<ExternalLink aria-hidden data-icon='inline-end' />
						<span className='sr-only'> (opens in a new tab)</span>
					</a>
				</Button>
			</div>
		</div>
	);
}

/** Development handoff: Sparks's draft of the Jira story, to check, refine and create. */
function DevelopmentHandoffDialog({ open, onOpenChange, draft, onDraftChange, submission, onCreate, projects, assignees, notice }: DevelopmentHandoffDialogProps) {
	const id = React.useId();
	const creating = submission.status === "creating";
	const missing = handoffMissing(draft);
	const isMissing = (field: HandoffRequired) => missing.some((m) => m.field === field);
	const set = (next: Partial<HandoffDraft>) => onDraftChange({ ...draft, ...next });
	// The required fields, to take her to the first one missing.
	const fields = React.useRef(new Map<HandoffRequired, HTMLElement | null>());
	const fieldRef = (field: HandoffRequired) => (el: HTMLElement | null) => {
		fields.current.set(field, el);
	};
	const showMissing = () => {
		const el = fields.current.get(missing[0]?.field);
		el?.scrollIntoView({ block: "center", behavior: "smooth" });
		el?.focus({ preventScroll: true });
	};
	const suggestions = [draft.functional, draft.acceptance, draft.rules, draft.implementation].some((list) => list.some((item) => item.suggested));
	const err = (field: HandoffRequired) => `${id}-${field}-error`;
	const drafted = `Drafted by Sparks from ${draft.source.path}, version ${draft.source.version}, the version your team assessed. Select any text to change it.${
		suggestions ? ' Lines marked "Suggestion" aren\'t settled in the idea yet: confirm or remove them. Left as they are, they go to Jira as "Proposed, to confirm".' : ""
	}`;

	return (
		<Dialog
			open={open}
			// While it's being created, it stays open: closing it mid-way would leave her not knowing whether it went.
			onOpenChange={(next) => {
				if (!next && creating) return;
				onOpenChange(next);
			}}
		>
			<DialogContent
				showCloseButton={!creating}
				className='gap-0 p-0 sm:max-w-[700px]'
				onEscapeKeyDown={(event) => creating && event.preventDefault()}
				onInteractOutside={(event) => creating && event.preventDefault()}
			>
				{submission.status === "created" ? (
					<Created submission={submission} onDone={() => onOpenChange(false)} />
				) : (
					// The dialog's own content is wrapped in its motion layer, so the height limit is here (DESIGN.md → "A dialog
					// with a fixed header and footer"): the header and footer stay, the sections scroll between them.
					<div className='flex max-h-[calc(100dvh-2rem)] flex-col sm:max-h-[calc(100dvh-4rem)]'>
						<DialogHeader className='shrink-0 gap-2 border-b border-border px-5 pt-6 pb-5 text-start sm:px-8'>
							<DialogTitle className='text-xl font-semibold text-foreground-prominent'>
								Development handoff
							</DialogTitle>
							<DialogDescription className='text-base text-foreground'>
								Review and refine the generated requirements before handing this idea off to development.
							</DialogDescription>
							{/* On a phone, it scrolls with the story instead, so the fixed header leaves room to read. */}
							<p className='hidden text-sm text-muted-foreground sm:block'>{drafted}</p>
						</DialogHeader>

						<div className='scrollbar-subtle min-h-0 flex-1 overflow-y-auto px-5 sm:px-8'>
						<fieldset disabled={creating} className='min-w-0'>
							<legend className='sr-only'>The Jira story</legend>
							<p className='pt-5 text-sm text-muted-foreground sm:hidden'>{drafted}</p>
							{/* Jira's fields first. No sprint, story points or estimates: those are the development team's. */}
							<Section title='Jira story' className='border-t-0'>
								<div className='grid gap-4 sm:grid-cols-2'>
									<Field label='Jira project' htmlFor={`${id}-project`}>
										<Select value={draft.projectId} onValueChange={(projectId) => set({ projectId })}>
											<SelectTrigger
												id={`${id}-project`}
												ref={fieldRef("projectId")}
												className='w-full'
												aria-invalid={isMissing("projectId") || undefined}
												aria-describedby={isMissing("projectId") ? err("projectId") : undefined}
											>
												<SelectValue placeholder='Choose a project' />
											</SelectTrigger>
											<SelectContent position='popper' className='w-[var(--radix-select-trigger-width)]'>
												{projects.map((project) => (
													<SelectItem key={project.id} value={project.id}>
														{project.name}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										{isMissing("projectId") ? <Required id={err("projectId")}>Choose the project your team plans in.</Required> : null}
									</Field>
									<Field label='Issue type' htmlFor={`${id}-type`}>
										<Select value={draft.issueType} onValueChange={(issueType) => set({ issueType: issueType as JiraIssueType })}>
											<SelectTrigger id={`${id}-type`} ref={fieldRef("issueType")} className='w-full'>
												<SelectValue />
											</SelectTrigger>
											<SelectContent position='popper' className='w-[var(--radix-select-trigger-width)]'>
												{jiraIssueTypes.map((type) => (
													<SelectItem key={type} value={type}>
														{type}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</Field>
									<Field label='Summary' htmlFor={`${id}-summary`} className='sm:col-span-2'>
										<input
											id={`${id}-summary`}
											ref={fieldRef("summary")}
											value={draft.summary}
											onChange={(event) => set({ summary: event.target.value })}
											aria-invalid={isMissing("summary") || undefined}
											aria-describedby={isMissing("summary") ? err("summary") : undefined}
											className={fieldInput}
										/>
										{isMissing("summary") ? <Required id={err("summary")}>Add a summary: it's the story's title in Jira.</Required> : null}
									</Field>
									<Field label='Priority' htmlFor={`${id}-priority`} optional>
										<Select value={draft.priority ?? "none"} onValueChange={(value) => set({ priority: value === "none" ? undefined : (value as JiraPriority) })}>
											<SelectTrigger id={`${id}-priority`} className='w-full'>
												<SelectValue />
											</SelectTrigger>
											<SelectContent position='popper' className='w-[var(--radix-select-trigger-width)]'>
												<SelectItem value='none'>Not set</SelectItem>
												{jiraPriorities.map((priority) => (
													<SelectItem key={priority} value={priority}>
														{priority}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</Field>
									<Field label='Assignee' htmlFor={`${id}-assignee`} optional>
										<Select value={draft.assigneeId ?? "unassigned"} onValueChange={(value) => set({ assigneeId: value === "unassigned" ? undefined : value })}>
											<SelectTrigger id={`${id}-assignee`} className='w-full'>
												<SelectValue />
											</SelectTrigger>
											<SelectContent position='popper' className='w-[var(--radix-select-trigger-width)]'>
												{/* As a person picked from a list elsewhere (`PeopleList`): 36px rows, their 24px avatar, the name, and
												    their title and team, muted, on the right; in the field once chosen, the avatar and name only. */}
												<SelectItem value='unassigned' className={personItem}>
													<Avatar className='size-6'>
														<AvatarFallback className='bg-neutral-muted text-icon'>
															<UserRound aria-hidden className='size-3.5' />
														</AvatarFallback>
													</Avatar>
													<span className='truncate'>Unassigned</span>
												</SelectItem>
												{assignees.map((person) => (
													<SelectItem key={person.id} value={person.id} className={personItem}>
														<PeopleAvatar option={{ kind: "person", name: person.name, avatarSrc: person.avatarSrc }} className='size-6' />
														<span className='truncate'>{person.name}</span>
														{person.detail ? (
															<span className='ms-auto shrink-0 text-xs font-normal text-muted-foreground in-data-[slot=select-value]:hidden'>
																{person.detail}
															</span>
														) : null}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
									</Field>
								</div>
							</Section>

							<Section title='User story' hint="Who it's for, what they need to do, and why.">
								<DocText
									ref={fieldRef("userStory")}
									aria-label='User story'
									placeholder='As a [type of customer], I want [to do something], so that [outcome].'
									value={draft.userStory}
									onChange={(userStory) => set({ userStory })}
									aria-invalid={isMissing("userStory") || undefined}
									aria-describedby={isMissing("userStory") ? err("userStory") : undefined}
								/>
								{isMissing("userStory") ? <Required id={err("userStory")}>Add the user story.</Required> : null}
							</Section>

							<Section title='Context and objective' hint='The business problem, why this matters, and the outcome it aims for.'>
								<DocText aria-label='Context and objective' value={draft.context} onChange={(context) => set({ context })} className='whitespace-pre-wrap' />
							</Section>

							<Section title='Functional requirements' hint='What it must do.'>
								<DocList
									items={draft.functional}
									onChange={(functional) => set({ functional })}
									itemLabel='Functional requirement'
									addLabel='Add a requirement'
									disabled={creating}
									invalid={isMissing("functional")}
									errorId={err("functional")}
									firstRef={fieldRef("functional")}
								/>
							</Section>

							<Section title='Acceptance criteria' hint="How the team knows it's done: each one can be tested on its own.">
								<DocList
									items={draft.acceptance}
									onChange={(acceptance) => set({ acceptance })}
									itemLabel='Acceptance criterion'
									addLabel='Add criteria'
									ordered
									disabled={creating}
									invalid={isMissing("acceptance")}
									errorId={err("acceptance")}
									firstRef={fieldRef("acceptance")}
								/>
							</Section>

							<Section title='Business rules' hint='The rules it has to follow.'>
								<DocList items={draft.rules} onChange={(rules) => set({ rules })} itemLabel='Business rule' addLabel='Add a rule' disabled={creating} empty='None.' />
							</Section>

							<Section title='Implementation considerations' hint="What it depends on and what engineering still has to check. How to build it is the team's call.">
								<DocList
									items={draft.implementation}
									onChange={(implementation) => set({ implementation })}
									itemLabel='Implementation consideration'
									addLabel='Add a consideration'
									disabled={creating}
									empty='None.'
								/>
							</Section>

							<Section title='Known issues and open questions' hint="What's still open, by how sure it is. Nothing here was tested with real customers.">
								<div className='flex flex-col gap-5'>
									{handoffIssueKinds.map((kind) => (
										<div key={kind} className='flex flex-col gap-2'>
											<Typography as='h4' size='sm' weight='semibold' className='text-foreground'>
												{handoffIssueTitles[kind]}
											</Typography>
											<DocList
												items={draft.issues[kind]}
												onChange={(items) => set({ issues: { ...draft.issues, [kind]: items } })}
												itemLabel={issueLabels[kind].item}
												addLabel={issueLabels[kind].add}
												disabled={creating}
												empty='None.'
											/>
										</div>
									))}
								</div>
							</Section>

							<Section title='Success criteria' hint="The targets agreed in Plan, apart from what the simulation projects and what's been measured.">
								<div className='flex flex-col gap-5'>
									{handoffSuccessKinds.map((kind) => (
										<div key={kind} className='flex flex-col gap-2'>
											<Typography as='h4' size='sm' weight='semibold' className='text-foreground'>
												{handoffSuccessTitles[kind]}
											</Typography>
											<DocList
												items={draft.success[kind]}
												onChange={(items) => set({ success: { ...draft.success, [kind]: items } })}
												itemLabel={successLabels[kind].item}
												addLabel={successLabels[kind].add}
												disabled={creating}
												empty={kind === "measured" ? "None yet: measured after launch." : "None."}
											/>
										</div>
									))}
								</div>
							</Section>

							<Section title='References' hint={`Links to version ${draft.source.version}, the version handed off, not your latest changes.`}>
								<ul className='flex flex-col gap-2'>
									{draft.references.map((ref) => (
										<li key={ref.id} className='flex flex-col'>
											<a
												href={ref.href}
												target='_blank'
												rel='noreferrer'
												// 14px, the same size as its line under it.
												className='w-fit rounded-sm text-sm font-medium text-link underline-offset-2 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50'
											>
												{ref.label}
												<span className='sr-only'> (opens in a new tab)</span>
											</a>
											<span className='text-sm text-muted-foreground'>{ref.detail}</span>
										</li>
									))}
								</ul>
							</Section>
						</fieldset>
						</div>

						<div className='flex shrink-0 flex-col gap-3 border-t border-border px-5 py-4 sm:px-8'>
							{submission.status === "failed" ? (
								<InlineAlert tone='destructive' action={{ label: "Try again", onClick: onCreate }}>
									The story wasn't created: {submission.error} Everything you wrote is still here.
								</InlineAlert>
							) : null}
							<div className='flex flex-col gap-3 sm:flex-row sm:items-center'>
								<div role='status' className='min-w-0 flex-1 text-sm'>
									{missing.length ? (
										<p className='flex flex-wrap items-center gap-x-2 gap-y-1 text-destructive'>
											<CircleAlert aria-hidden className='size-4 shrink-0' />
											<span>To create the story, add {inWords(missing.map((m) => m.label))}.</span>
											<Button variant='link' size='sm' className='h-auto p-0 text-sm font-medium text-destructive' onClick={showMissing}>
												Show me
											</Button>
										</p>
									) : notice ? (
										<p className='text-muted-foreground'>{notice}</p>
									) : null}
								</div>
								<div className='flex shrink-0 flex-col-reverse gap-2 sm:flex-row'>
									<Button variant='outline' disabled={creating} onClick={() => onOpenChange(false)}>
										Cancel
									</Button>
									<Button variant='neutral' disabled={creating || missing.length > 0} aria-busy={creating || undefined} onClick={onCreate}>
										{creating ? "Creating in Jira…" : "Create in Jira"}
									</Button>
								</div>
							</div>
						</div>
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}

export { DevelopmentHandoffDialog, type DevelopmentHandoffDialogProps };
