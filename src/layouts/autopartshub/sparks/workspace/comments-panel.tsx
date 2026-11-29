import * as React from "react";
import { ChevronLeft, CircleCheck, ListFilter, MessageSquare } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/data-display/avatar";
import { Badge } from "@/components/data-display/badge";
import { Button } from "@/components/buttons/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/overlays/dropdown-menu";
import { formatRelativeDate } from "@/lib/relative-date";
import { cn } from "@/lib/utils";

import { MentionText, type PrototypeComment } from "../prototype/prototype-comments";
import { reviewerCommentNotes, ReviewerList, ReviewerStatus, ReviewerTime, type IdeaComment, type Reviewer } from "../review/review-panel";
import { HeaderIconButton } from "../../header-icon-button";
import { SidePanel } from "./side-panel";

type CommentsPanelProps = {
	/** The reviewers, with their status and, once given, their comment, view and why. Empty before the concept is in review. */
	reviewers: Reviewer[];
	/** What she hasn't opened, by id: the reviewers with new feedback, and the new comments on the prototype. They show the unread dot. */
	unread?: string[];
	/** She opened a reviewer's comment: it's read now. */
	onRead?: (id: string) => void;
	/**
	 * The comments pinned on the prototype, hers and the reviewers' (a reviewer's `author.role` is their team), under "On
	 * the prototype": open ones newest first, then "Resolved". Each reviewer's also show when their comment is opened.
	 */
	prototypeComments?: PrototypeComment[];
	/** Selecting one opens it on the prototype (its pin's thread, to read, reply or resolve); without it, they're only listed. */
	onOpenPrototypeComment?: (id: string) => void;
	/** The reviewers' comments on parts of the idea, in the list with the prototype's, newest first, and in each reviewer's comment. */
	ideaComments?: IdeaComment[];
	/** Selecting one opens its part in Review, brought into view. */
	onOpenIdeaComment?: (id: string) => void;
	onClose: () => void;
	/**
	 * Opens at a reviewer's comments (their comment, view and what they wrote on the idea and the prototype), e.g. from
	 * their comments line in Review status; `key` tells a new request from the same one.
	 */
	openReviewer?: { id: string; key: number };
	/** Take focus when it opens (from "Comments", or at a reviewer). */
	autoFocus?: boolean;
	className?: string;
};

/**
 * Which comments the Comments panel shows (prds/sparks-review.md, "Comments on the idea"): only what's new (`newOnly`,
 * what she hasn't opened), open (not resolved yet) and resolved ones, on the idea and on the prototype. Resolved ones
 * are hidden to start; everything shows, new or not.
 */
type CommentFilters = { newOnly: boolean; open: boolean; resolved: boolean; idea: boolean; prototype: boolean };
const defaultCommentFilters: CommentFilters = { newOnly: false, open: true, resolved: false, idea: true, prototype: true };

/** Whether a comment shows with these filters: whether it's new (`isNew`), its state (open or resolved) and where it is. */
const showsComment = (filters: CommentFilters, comment: { resolved?: boolean }, where: "idea" | "prototype", isNew = false) =>
	filters[where] && (comment.resolved ? filters.resolved : filters.open) && (!filters.newOnly || isNew);

/**
 * The filters, from an icon beside the Comments panel's X (where "Add comment" was): a menu of checkboxes, "Show" (Not
 * resolved, Resolved, then "Only unread" with `newFilter`: where what's unread is tracked, Dana's Comments) and "Where"
 * (On the idea, On the prototype). The dot shows while they differ from the start.
 */
function CommentFiltersMenu({
	filters,
	onChange,
	newFilter = false,
}: {
	filters: CommentFilters;
	onChange: (filters: CommentFilters) => void;
	newFilter?: boolean;
}) {
	const changed = (Object.keys(defaultCommentFilters) as (keyof CommentFilters)[]).some((key) => filters[key] !== defaultCommentFilters[key]);
	const item = (key: keyof CommentFilters, label: string) => (
		<DropdownMenuCheckboxItem
			checked={filters[key]}
			onCheckedChange={(on) => onChange({ ...filters, [key]: Boolean(on) })}
			// Choosing one keeps the menu open, to set the others.
			onSelect={(event) => event.preventDefault()}
		>
			{label}
		</DropdownMenuCheckboxItem>
	);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<HeaderIconButton label='Filter comments' tooltip='Filter' dot={changed}>
					<ListFilter aria-hidden />
				</HeaderIconButton>
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end' className='min-w-[200px]'>
				<DropdownMenuLabel>Show</DropdownMenuLabel>
				{item("open", "Not resolved")}
				{item("resolved", "Resolved")}
				{/* Last in "Show": it narrows what the two above show to what she hasn't read. */}
				{newFilter ? item("newOnly", "Only unread") : null}
				<DropdownMenuSeparator />
				<DropdownMenuLabel>Where</DropdownMenuLabel>
				{item("idea", "On the idea")}
				{item("prototype", "On the prototype")}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** Two initials, as on the comment's pin, so the avatar's color matches it (Avatar picks the color from them). */
const initialsOf = (name: string) =>
	name
		.split(/\s+/)
		.map((word) => word.charAt(0))
		.slice(0, 2)
		.join("")
		.toUpperCase();

/**
 * A comment on the prototype: her avatar, name and when, where it is (the path, the audience, the device, what she clicked), then
 * the comment. A button that opens its pin while the prototype is on screen. `byPerson`: under one person's comments,
 * whose photo is at the top: no avatar here, and the text in line with theirs.
 */
function PrototypeCommentRow({
	comment,
	unread = false,
	onOpen,
	byPerson = false,
	subtitle,
}: {
	comment: PrototypeComment;
	unread?: boolean;
	onOpen?: (id: string) => void;
	byPerson?: boolean;
	/** Their title and team under the name ("Engineering manager · Engineering"); the comment's `role` otherwise. */
	subtitle?: string;
}) {
	const replies = comment.replies?.length ?? 0;
	const time = formatRelativeDate(comment.createdAt);
	const where = [comment.path?.label, comment.scope.audienceLabel, comment.scope.device === "phone" ? "Phone" : "Desktop", comment.where ? `"${comment.where}"` : null]
		.filter(Boolean)
		.join(" · ");
	const content = (
		<>
			{/* New, not opened yet: the reviewers' unread dot, before it, centered on the name's line. */}
			{unread ? (
				<span className={cn("absolute top-4 size-2 rounded-full bg-(--sky-500)", byPerson ? "-left-2.5" : "-left-1.5")}>
					<span className='sr-only'>New: </span>
				</span>
			) : null}
			{/* Centered on the name and the title under it (20px + 2px + 16px lines: 4px down), as at the top of a person's comments. */}
			{byPerson ? null : (
				<Avatar className={cn("size-8 shrink-0", (subtitle ?? comment.author.role) ? "mt-1" : "-mt-1.5")}>
					{comment.author.avatarSrc ? <AvatarImage src={comment.author.avatarSrc} alt='' /> : null}
					<AvatarFallback className='text-xs'>{initialsOf(comment.author.name)}</AvatarFallback>
				</Avatar>
			)}
			<span className='flex min-w-0 flex-1 flex-col gap-0.5'>
				{/* The name with when on its right, then their title and team under it: as at the top of a person's comments. */}
				<span className='flex min-w-0 items-baseline gap-2'>
					<span className='truncate text-sm font-semibold text-foreground'>{comment.author.name}</span>
					<time dateTime={comment.createdAt} title={time.title} className='ms-auto shrink-0 text-xs text-muted-foreground'>
						{time.label}
					</time>
				</span>
				{(subtitle ?? comment.author.role) ? <span className='truncate text-xs text-muted-foreground'>{subtitle ?? comment.author.role}</span> : null}
				<span className='truncate text-xs text-muted-foreground'>{where}</span>
				<span className={cn("text-sm whitespace-pre-line", comment.resolved ? "text-muted-foreground" : "text-foreground")}>
					<MentionText text={comment.text} mentions={comment.mentions} />
				</span>
				{/* The thread: how many replies, and whether it's resolved. */}
				{replies || comment.resolved ? (
					<span className='flex items-center gap-3 pt-0.5 text-xs text-muted-foreground'>
						{replies ? (
							<span className='flex items-center gap-1 text-link'>
								<MessageSquare aria-hidden className='size-3.5' />
								{replies} {replies === 1 ? "reply" : "replies"}
							</span>
						) : null}
						{comment.resolved ? (
							<span className='flex items-center gap-1 text-success'>
								<CircleCheck aria-hidden className='size-3.5' />
								Resolved
							</span>
						) : null}
					</span>
				) : null}
			</span>
		</>
	);
	// Under one person (`byPerson`): 8px of fill around the row (`-mx-2 px-2`), so its text lines up with theirs.
	const classes = cn("relative flex items-start gap-3 rounded-lg px-2 py-2.5 text-start", byPerson ? "-mx-2 w-[calc(100%+1rem)]" : "w-full");
	return onOpen ? (
		<button type='button' className={cn(classes, "outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring")} onClick={() => onOpen(comment.id)}>
			{content}
		</button>
	) : (
		<div className={classes}>{content}</div>
	);
}

/**
 * A reviewer's comment on a part of the idea: who, their team, when, which part, the text, and "Unclear". Opens the part
 * in Review. `byPerson`: as `PrototypeCommentRow`'s, no avatar, the text in line with the person's above.
 */
function IdeaCommentRow({
	comment,
	onOpen,
	byPerson = false,
	subtitle,
}: {
	comment: IdeaComment;
	onOpen?: (id: string) => void;
	byPerson?: boolean;
	/** As `PrototypeCommentRow`'s. */
	subtitle?: string;
}) {
	const time = formatRelativeDate(comment.createdAt);
	const content = (
		<>
			{/* Centered on the name and the title under it (20px + 2px + 16px lines: 4px down), as at the top of a person's comments. */}
			{byPerson ? null : (
				<Avatar className={cn("size-8 shrink-0", (subtitle ?? comment.author.role) ? "mt-1" : "-mt-1.5")}>
					{comment.author.avatarSrc ? <AvatarImage src={comment.author.avatarSrc} alt='' /> : null}
					<AvatarFallback className='text-xs'>{initialsOf(comment.author.name)}</AvatarFallback>
				</Avatar>
			)}
			<span className='flex min-w-0 flex-1 flex-col gap-0.5'>
				{/* The name with when on its right, then their title and team under it: as at the top of a person's comments. */}
				<span className='flex min-w-0 items-baseline gap-2'>
					<span className='truncate text-sm font-semibold text-foreground'>{comment.author.name}</span>
					<time dateTime={comment.createdAt} title={time.title} className='ms-auto shrink-0 text-xs text-muted-foreground'>
						{time.label}
					</time>
				</span>
				{(subtitle ?? comment.author.role) ? <span className='truncate text-xs text-muted-foreground'>{subtitle ?? comment.author.role}</span> : null}
				<span className='truncate text-xs text-muted-foreground'>On "{comment.part}"</span>
				{/* The text it's about, when it started from a selection. */}
				{comment.quote ? <span className='line-clamp-2 border-s-2 border-border-defined ps-2 text-xs text-muted-foreground'>{comment.quote}</span> : null}
				<span className='text-sm whitespace-pre-line text-foreground'>{comment.text}</span>
				{comment.unclear ? (
					<span className='pt-0.5'>
						<Badge variant='flat' tone='amber' size='xxs'>
							Unclear
						</Badge>
					</span>
				) : null}
				{comment.addressed ? (
					<span className='flex items-start gap-1 pt-0.5 text-xs text-muted-foreground'>
						<CircleCheck aria-hidden className='mt-px size-3.5 shrink-0 text-success' />
						<span>
							<span className='font-medium text-success'>Addressed.</span> {comment.addressed}
						</span>
					</span>
				) : null}
			</span>
		</>
	);
	const classes = cn("flex items-start gap-3 rounded-lg px-2 py-2.5 text-start", byPerson ? "-mx-2 w-[calc(100%+1rem)]" : "w-full");
	return onOpen ? (
		<button type='button' className={cn(classes, "outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring")} onClick={() => onOpen(comment.id)}>
			{content}
		</button>
	) : (
		<div className={classes}>{content}</div>
	);
}

/**
 * "Comments" (prds/sparks.md, "The concept workspace"): the reviewers' feedback, in a column on the right edge
 * (`SidePanel`, as Figma's "Plan summary", 63:12460): each section's title lg semibold, a line and 24px between sections. The list is Review's (`ReviewerList`); a reviewer who has commented or given
 * their view opens their comment, with the unread dot while it's new. Then every comment, on the idea and on the
 * prototype (hers and the reviewers'), in one list, newest first, open ones then resolved, each opening where it is; the
 * filters' "Where" narrows it. Not in Figma yet.
 */
function CommentsPanel({
	reviewers,
	unread = [],
	onRead,
	prototypeComments = [],
	onOpenPrototypeComment,
	ideaComments = [],
	onOpenIdeaComment,
	onClose,
	openReviewer,
	autoFocus,
	className,
}: CommentsPanelProps) {
	const [openId, setOpenId] = React.useState<string | undefined>(openReviewer?.id);
	// At a reviewer, from elsewhere (Review status): their comments, as if she'd selected them here; read now. Each new
	// request (`key`) once, the first one as the panel opens.
	const openedFor = React.useRef<number>(undefined);
	React.useEffect(() => {
		if (!openReviewer || openReviewer.key === openedFor.current) return;
		openedFor.current = openReviewer.key;
		setOpenId(openReviewer.id);
		onRead?.(openReviewer.id);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [openReviewer?.key]);
	const open = reviewers.find((reviewer) => reviewer.id === openId);
	const backRef = React.useRef<HTMLButtonElement>(null);
	const listFocus = React.useRef<string | undefined>(undefined);
	const given = reviewers.filter((reviewer) => reviewer.status === "view").length;
	// What a reviewer wrote: by the person, not their team (a team has several reviewers).
	const pinsBy = (name: string) => prototypeComments.filter((comment) => comment.author.name === name);
	const ideaBy = (name: string) => ideaComments.filter((comment) => comment.author.name === name);
	// A reviewer's title and team under their name on each of their comments ("Engineering manager · Engineering"), as at
	// the top of their comments; anyone else's comment keeps its own `role`.
	const subtitleOf = (name: string) => {
		const reviewer = reviewers.find((candidate) => candidate.name === name);
		return reviewer ? (reviewer.subtitle ?? reviewer.department) : undefined;
	};
	const [filters, setFilters] = React.useState(defaultCommentFilters);
	// What's new: the reviewers with feedback she hasn't opened (and their comments on the idea, which aren't tracked one
	// by one), and the comments on the prototype she hasn't opened.
	const newReviewers = reviewers.filter((reviewer) => unread.includes(reviewer.id));
	// The reviewers' assessments follow the filters too: each is on the idea and never resolved, so it shows while "On the
	// idea" and "Not resolved" are on (and, with "Only unread", only while it's new).
	const shownReviewers = !filters.idea || !filters.open ? [] : filters.newOnly ? newReviewers : reviewers;
	const ideaIsNew = (comment: IdeaComment) => newReviewers.some((reviewer) => reviewer.name === comment.author.name);
	// Every comment, on the idea and on the prototype, in one list, newest first (each row says where it is); the filters'
	// "Where" (On the idea, On the prototype) narrows it. Open ones first, then the resolved ones under "Resolved (n)".
	type Entry = { kind: "idea"; comment: IdeaComment } | { kind: "prototype"; comment: PrototypeComment };
	const entries: Entry[] = [
		...ideaComments.map((comment): Entry => ({ kind: "idea", comment })),
		...prototypeComments.map((comment): Entry => ({ kind: "prototype", comment })),
	]
		.filter((entry) =>
			showsComment(filters, entry.comment, entry.kind, entry.kind === "idea" ? ideaIsNew(entry.comment) : unread.includes(entry.comment.id)),
		)
		.sort((a, b) => b.comment.createdAt.localeCompare(a.comment.createdAt));
	const openEntries = entries.filter((entry) => !entry.comment.resolved);
	const resolvedEntries = entries.filter((entry) => entry.comment.resolved);
	const allComments = [...ideaComments, ...prototypeComments];
	// A line between comments, as between reviewers (`ReviewerList`): 6px outside the row's own 10px, so 16px on each side
	// of it (none above the first or below the last).
	const row = (entry: Entry) => (
		<li key={entry.comment.id} className='py-1.5 first:pt-0 last:pb-0'>
			{entry.kind === "idea" ? (
				<IdeaCommentRow comment={entry.comment} onOpen={onOpenIdeaComment} subtitle={subtitleOf(entry.comment.author.name)} />
			) : (
				<PrototypeCommentRow
					comment={entry.comment}
					unread={unread.includes(entry.comment.id)}
					onOpen={onOpenPrototypeComment}
					subtitle={subtitleOf(entry.comment.author.name)}
				/>
			)}
		</li>
	);

	const openComment = (id: string) => {
		setOpenId(id);
		onRead?.(id);
	};
	const backToList = () => {
		listFocus.current = openId;
		setOpenId(undefined);
	};
	// Opening a comment puts focus on "All comments"; going back, on the reviewer it came from.
	React.useEffect(() => {
		if (open) backRef.current?.focus();
	}, [open]);

	return (
		<SidePanel
			title='Comments'
			// Filters beside the X; adding a comment is on what it's about (the prototype's toolbar, the idea's header).
			actions={<CommentFiltersMenu filters={filters} onChange={setFilters} newFilter />}
			closeLabel='Close comments'
			onClose={onClose}
			autoFocus={autoFocus}
			className={className}
			bodyClassName='gap-6'
		>
			{open ? (
				<article aria-label={`${open.name}'s comment`} className='flex flex-col gap-4'>
					<Button ref={backRef} variant='link' className='h-auto w-fit gap-1 p-0 font-semibold text-link' onClick={backToList}>
						<ChevronLeft aria-hidden />
						All comments
					</Button>
					<div className='flex flex-col gap-1'>
						{/* Their photo (32px), centered on their name and their title and team (no gap), as in Share's lists and the
						    "Each reviewer's assessment" list; everything under it starts at the photo's left edge. */}
						<div className='flex min-w-0 items-center gap-2'>
							<Avatar className='shrink-0'>
								{open.avatarSrc ? <AvatarImage src={open.avatarSrc} alt='' /> : null}
								<AvatarFallback>{initialsOf(open.name)}</AvatarFallback>
							</Avatar>
							<div className='min-w-0 flex-1'>
								{/* The name, and when they got where they stand on its right, as in the list. */}
								<div className='flex min-w-0 items-baseline'>
									<h3 className='truncate text-base font-semibold text-foreground'>{open.name}</h3>
									<ReviewerTime reviewer={open} />
								</div>
								<p className='truncate text-xs text-muted-foreground'>{open.subtitle ?? open.department}</p>
							</div>
						</div>
						{/* Where they stand, under their team, 6px below it, as in the list. */}
						<span className='flex pt-0.5'>
							<ReviewerStatus reviewer={open} size='xs' withTime={false} />
						</span>
					</div>
					{open.comment ? <p className='text-sm text-foreground'>{open.comment}</p> : null}
					{open.status === "view" && open.why && open.why !== open.comment ? (
						<div className='flex flex-col gap-1'>
							<p className='text-xs text-muted-foreground'>Their view</p>
							<p className='text-sm text-foreground'>"{open.why}"</p>
						</div>
					) : null}
						{open.status === "commented" ? <p className='text-xs text-muted-foreground'>Their view on whether it should advance is still to come.</p> : null}
						{/* What they said on parts of the idea: each opens its part in Review. */}
						{ideaBy(open.name).length ? (
							<section aria-labelledby='comments-their-parts' className='flex flex-col gap-1 border-t border-border pt-4'>
								<h4 id='comments-their-parts' className='pb-1 text-sm font-semibold text-foreground'>
									On the idea
								</h4>
								<ul className='flex flex-col gap-0.5'>
									{ideaBy(open.name).map((comment) => (
										<li key={comment.id}>
											<IdeaCommentRow comment={comment} onOpen={onOpenIdeaComment} byPerson subtitle={subtitleOf(comment.author.name)} />
										</li>
									))}
								</ul>
							</section>
						) : null}
						{/* What they pinned on the prototype: each opens its thread there. */}
						{pinsBy(open.name).length ? (
							<section aria-labelledby='comments-their-pins' className='flex flex-col gap-1 border-t border-border pt-4'>
								<h4 id='comments-their-pins' className='pb-1 text-sm font-semibold text-foreground'>
									On the prototype
								</h4>
								<ul className='flex flex-col gap-0.5'>
									{pinsBy(open.name).map((comment) => (
										<li key={comment.id}>
											<PrototypeCommentRow
												comment={comment}
												unread={unread.includes(comment.id)}
												onOpen={onOpenPrototypeComment}
												byPerson
												subtitle={subtitleOf(comment.author.name)}
											/>
										</li>
									))}
								</ul>
							</section>
						) : null}
					</article>
			) : reviewers.length || prototypeComments.length || ideaComments.length ? (
				<>
					{/* Only unread, and nothing is: says so, instead of an empty panel. */}
					{filters.newOnly && !shownReviewers.length && !entries.length ? (
						<div className='flex flex-col gap-1'>
							<p className='text-sm font-medium text-foreground'>Nothing unread</p>
							<p className='text-sm text-muted-foreground'>You've read every comment and view. Turn off "Only unread" to see them all.</p>
						</div>
					) : null}
					{shownReviewers.length ? (
						<section aria-labelledby='comments-reviewers' className='flex flex-col gap-2'>
							<h3 id='comments-reviewers' className='text-lg font-semibold text-foreground'>
								Each reviewer&apos;s assessment
							</h3>
							<p className='text-sm text-muted-foreground'>
								{given === reviewers.length
									? "Every reviewer has given their view."
									: `${given} of ${reviewers.length} reviewers have given their view.`}
							</p>
							<div
								ref={(element) => {
									// Back from a comment: focus the reviewer it came from.
									if (!element || !listFocus.current) return;
									const index = shownReviewers.findIndex((reviewer) => reviewer.id === listFocus.current);
									listFocus.current = undefined;
									element.querySelectorAll("li")[index]?.querySelector("button")?.focus();
								}}
							>
								<ReviewerList
									reviewers={shownReviewers}
									unread={unread}
									onOpen={openComment}
									notes={reviewerCommentNotes(reviewers, ideaComments, prototypeComments)}
								/>
							</div>
						</section>
					) : null}
					{/* The comments, on the idea and on the prototype, in one list with no section titles: "Where" in the filters
					    narrows it, and each row says where it is. After the reviewers, the line under them is 16px from the last
					    one's text and from the first comment's, as between reviewers: the body's 24px gap less 16 (`-mt-4`), then
					    6px over the row's own 10px (`pt-1.5`). */}
					{/* With no comments yet, it still shows, to say so, when the filters hide the assessments. */}
					{(allComments.length || !shownReviewers.length) && !(filters.newOnly && !entries.length) ? (
						<section aria-label='All comments' className={cn("flex flex-col gap-1", shownReviewers.length && "-mt-4 border-t border-border pt-1.5")}>
							<ul className='flex flex-col divide-y divide-border'>{openEntries.map(row)}</ul>
							{/* Nothing to show: everything's resolved, or the filters hide what there is. */}
							{!entries.length ? (
								<p className='px-2 text-sm text-muted-foreground'>
									{allComments.length && filters.open && !filters.resolved && allComments.every((comment) => comment.resolved)
										? "Every comment is resolved."
										: "No comments here with these filters."}
								</p>
							) : null}
							{resolvedEntries.length ? (
								<>
									{openEntries.length ? <h4 className='px-2 pt-3 pb-1 text-xs font-semibold text-muted-foreground'>Resolved ({resolvedEntries.length})</h4> : null}
									<ul className='flex flex-col divide-y divide-border'>{resolvedEntries.map(row)}</ul>
								</>
							) : null}
						</section>
					) : null}
				</>
			) : (
				<div className='flex flex-col gap-1'>
					<p className='text-sm font-medium text-foreground'>No comments yet</p>
					<p className='text-sm text-muted-foreground'>Comments you add on the prototype, and reviewers' feedback in Review, show up here.</p>
				</div>
			)}
		</SidePanel>
	);
}

export { CommentFiltersMenu, CommentsPanel, defaultCommentFilters, showsComment, type CommentFilters, type CommentsPanelProps };
