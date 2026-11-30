import * as React from "react";
import { ArrowUp, AtSign, CircleCheck, Ellipsis, Trash2 } from "lucide-react";
import { motion } from "motion/react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/data-display/avatar";
import { Button } from "@/components/buttons/button";
import { handlePeopleKeys, matchPeople, PeopleList, type PeopleOption } from "@/components/forms/people-list";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/overlays/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/overlays/tooltip";
import { confirmPattern, fadeVariants, iconSwapReducedVariants, iconSwapVariants, motionDuration, revealVariants, useMotionPreference } from "@/lib/motion";
import { formatRelativeDate } from "@/lib/relative-date";
import { cn } from "@/lib/utils";

/*
 * A comment thread and the box to write a comment (Figma: Sparks "Comment thread (popover)", 114:1655: Sates=Default,
 * HasValue, Replied, Resolved). Content only: put it in a `PopoverContent` (`w-86 p-0`), which draws the panel
 * (popover fill, border, 16px corners, shadow-2xl). Not in sparks.ds yet.
 */

/** Who wrote a comment: name, photo, and the line under the name (title and team, "Product designer · UX team"). */
type CommentAuthor = { name: string; avatarSrc?: string; role?: string };

/** One message in a thread: the comment, then each reply. `content` is its text, as the app renders it (e.g. with its "@" tags). */
type CommentThreadMessage = {
	id: string;
	author: CommentAuthor;
	/** When (ISO): "3 hr ago", the exact date on hover. */
	createdAt: string;
	content: React.ReactNode;
	/** The text it's about, when it was started from a selection: quoted above it. */
	quote?: string;
};

const initials = (name: string) =>
	name
		.split(" ")
		.map((part) => part[0])
		.join("")
		.slice(0, 2)
		.toUpperCase();

/** The text a comment is about, quoted: a line on its left, muted, at most three lines. */
function CommentQuote({ text, className }: { text: string; className?: string }) {
	return (
		<p data-slot='comment-quote' className={cn("line-clamp-3 border-s-2 border-border-defined ps-2 text-sm text-muted-foreground", className)}>
			{text}
		</p>
	);
}

/**
 * A comment's text with its tags ("@Ana Silva", "@Catalog") as pills: the brand color on its muted fill, the same size
 * and weight as the text around it. The fill reaches 2px past the name as a shadow, not padding, so a tag takes exactly
 * the room of its text: the box draws its text this way under the field, and the caret must stay in step with it.
 */
function CommentText({ text, mentions = [] }: { text: string; mentions?: Pick<PeopleOption, "name">[] }) {
	const names = [...new Set(mentions.map((m) => m.name))].sort((x, y) => y.length - x.length);
	if (!names.length) return <>{text}</>;
	const pattern = new RegExp(`(@(?:${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")}))`, "g");
	return (
		<>
			{text.split(pattern).map((piece, index) =>
				index % 2 ? (
					<span
						key={index}
						data-slot='comment-mention'
						className='rounded-sm bg-brand-muted text-primary shadow-[0_0_0_2px_var(--color-brand-muted)] [box-decoration-break:clone]'
					>
						{piece}
					</span>
				) : (
					piece
				),
			)}
		</>
	);
}

/** The "@…" being typed right before the caret, if any: where it starts and what's typed after it. */
function mentionQuery(text: string, caret: number) {
	const before = text.slice(0, caret);
	const at = before.lastIndexOf("@");
	if (at < 0 || (at > 0 && !/\s/.test(before[at - 1]))) return undefined;
	const query = before.slice(at + 1);
	return query.length <= 30 && !/\n/.test(query) ? { start: at, query } : undefined;
}

type CommentBoxProps = {
	/** Sent with Enter or the send button: the text, trimmed, and the people and teams still tagged in it. Then it empties. */
	onSubmit: (text: string, mentions: PeopleOption[]) => void;
	/** The field's name, and the send button's ("Add comment" for "Comment", "Send reply" for "Reply"). */
	label?: string;
	placeholder?: string;
	autoFocus?: boolean;
	/** Who can be tagged with "@": people and departments. Without it, there's no "@". */
	mentionable?: PeopleOption[];
	className?: string;
};

/**
 * The box to write a comment or a reply (Figma "Sates=Default" and "HasValue"): one line that grows with the text, then
 * "@" on the left and send on the right, with no line between them. Enter sends, Shift+Enter adds a line. With
 * `mentionable`, "@" (typed, or the button) opens the people and teams to tag (`PeopleList`): typing narrows it, ↑/↓
 * move, Enter or Tab picks, Esc closes only the list.
 */
function CommentBox({ onSubmit, label = "Comment", placeholder = "Add a comment", autoFocus = true, mentionable = [], className }: CommentBoxProps) {
	const [text, setText] = React.useState("");
	const [caret, setCaret] = React.useState(0);
	const [tagged, setTagged] = React.useState<PeopleOption[]>([]);
	const [active, setActive] = React.useState(0);
	const [dismissed, setDismissed] = React.useState<number>();
	const ref = React.useRef<HTMLTextAreaElement>(null);
	// The box the "@" list opens under.
	const boxRef = React.useRef<HTMLDivElement>(null);
	const mirrorRef = React.useRef<HTMLDivElement>(null);
	const listId = React.useId();

	const query = mentionable.length ? mentionQuery(text, caret) : undefined;
	const matches = query ? matchPeople(mentionable, query.query) : [];
	const listOpen = Boolean(query) && matches.length > 0 && dismissed !== query?.start;
	React.useEffect(() => setActive(0), [query?.query]);

	// One line to start, growing with the text (up to 160px, then it scrolls).
	React.useLayoutEffect(() => {
		const el = ref.current;
		if (!el) return;
		el.style.height = "auto";
		el.style.height = `${el.scrollHeight}px`;
	}, [text]);

	const submit = () => {
		const value = text.trim();
		if (!value) return;
		// Only the tags still in the text.
		onSubmit(value, tagged.filter((m) => value.includes(`@${m.name}`)));
		setText("");
		setTagged([]);
		setCaret(0);
	};
	// Where the caret goes after a tag is put in: set right after the text renders, before she types on.
	const pendingCaret = React.useRef<number>(undefined);
	React.useLayoutEffect(() => {
		const position = pendingCaret.current;
		if (position === undefined || !ref.current) return;
		pendingCaret.current = undefined;
		ref.current.focus();
		ref.current.setSelectionRange(position, position);
		setCaret(position);
	}, [text]);
	const pick = (mention: PeopleOption) => {
		if (!query) return;
		const inserted = `@${mention.name} `;
		setText(text.slice(0, query.start) + inserted + text.slice(caret));
		setTagged((current) => (current.some((m) => m.id === mention.id) ? current : [...current, mention]));
		// Picked: the list closes; a new "@" opens it again.
		setDismissed(query.start);
		pendingCaret.current = query.start + inserted.length;
	};
	// The "@" button: starts a tag where the caret is (after a space), and opens the list.
	const startMention = () => {
		const position = ref.current?.selectionStart ?? text.length;
		const before = text.slice(0, position);
		const insert = before && !/\s$/.test(before) ? " @" : "@";
		setText(before + insert + text.slice(position));
		setDismissed(undefined);
		pendingCaret.current = position + insert.length;
	};

	return (
		<form
			data-slot='comment-box'
			// 12px sides, 8px top and bottom; the text 4px further in, so it lines up 16px in, with the thread.
			className={cn("flex flex-col px-3 py-2", className)}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<div ref={boxRef} className='relative'>
				{/* The text as it reads, under the field (whose own text is transparent, its caret and selection still there):
				    each tag as a pill. Same size, padding and wrapping as the field, and scrolled with it. */}
				<div
					ref={mirrorRef}
					aria-hidden
					className='pointer-events-none absolute inset-0 overflow-hidden px-1 py-2 text-sm break-words whitespace-pre-wrap text-foreground'
				>
					<CommentText text={text} mentions={tagged.filter((m) => text.includes(`@${m.name}`))} />
					{/* A last empty line still takes its height. */}
					{text.endsWith("\n") ? "\u200b" : null}
				</div>
				<textarea
					ref={ref}
					autoFocus={autoFocus}
					aria-label={label}
					placeholder={placeholder}
					rows={1}
					value={text}
					role={mentionable.length ? "combobox" : undefined}
					aria-autocomplete={mentionable.length ? "list" : undefined}
					aria-expanded={mentionable.length ? listOpen : undefined}
					aria-controls={listOpen ? listId : undefined}
					aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
					onChange={(event) => {
						setText(event.target.value);
						setCaret(event.target.selectionStart);
					}}
					onSelect={(event) => setCaret(event.currentTarget.selectionStart)}
					onScroll={(event) => {
						if (mirrorRef.current) mirrorRef.current.scrollTop = event.currentTarget.scrollTop;
					}}
					onKeyDown={(event) => {
						// The list's keys first; Esc closes the list, not the comment.
						if (listOpen && handlePeopleKeys(event, { options: matches, active, setActive, pick, close: () => setDismissed(query?.start) }))
							return;
						if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
							event.preventDefault();
							submit();
						}
					}}
					className='relative block max-h-40 w-full resize-none bg-transparent px-1 py-2 text-sm break-words text-transparent caret-foreground outline-none placeholder:text-muted-foreground'
				/>
				{/* The people and teams to tag, under the box (the same list as Share's field). */}
				{listOpen ? (
					<PeopleList id={listId} label='People and teams' options={matches} active={active} onActiveChange={setActive} onPick={pick} anchor={boxRef} inset={8} />
				) : null}
			</div>
			{/* "@" at the bottom left (28px, a 14px icon), to tag someone; send on the right (24px, the brand color, a 12px
			    arrow), at 30% until there's text. */}
			<div className={cn("flex items-center", mentionable.length ? "justify-between" : "justify-end")}>
				{mentionable.length ? (
					<Tooltip>
						<TooltipTrigger asChild>
							<Button type='button' variant='ghost' size='icon' aria-label='Mention someone' className='size-7 rounded-full text-icon [&_svg]:size-3.5' onClick={startMention}>
								<AtSign aria-hidden />
							</Button>
						</TooltipTrigger>
						<TooltipContent side='bottom' sideOffset={6}>
							Mention someone
						</TooltipContent>
					</Tooltip>
				) : null}
				<Button
					type='submit'
					size='icon'
					aria-label={label === "Comment" ? "Add comment" : `Send ${label.toLowerCase()}`}
					disabled={!text.trim()}
					className='size-6 rounded-full disabled:opacity-30 [&_svg]:size-3'
				>
					<ArrowUp aria-hidden />
				</Button>
			</div>
		</form>
	);
}

/** sparks.ds "circle-check" Style=Solid: the circle filled, the check cut out (lucide's check, 2px, round). */
function CircleCheckSolid({ className }: { className?: string }) {
	const id = React.useId();
	return (
		<svg viewBox='0 0 24 24' aria-hidden className={className}>
			<mask id={id}>
				<rect width='24' height='24' fill='white' />
				<path d='m9 12 2 2 4-4' fill='none' stroke='black' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
			</mask>
			<circle cx='12' cy='12' r='11' fill='currentColor' mask={`url(#${id})`} />
		</svg>
	);
}

/** The same, with lucide's x cut out (circle-x, Solid): a scenario that struggled, beside `CircleCheckSolid`'s done. */
function CircleXSolid({ className }: { className?: string }) {
	const id = React.useId();
	return (
		<svg viewBox='0 0 24 24' aria-hidden className={className}>
			<mask id={id}>
				<rect width='24' height='24' fill='white' />
				<path d='m15 9-6 6M9 9l6 6' fill='none' stroke='black' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
			</mask>
			<circle cx='12' cy='12' r='11' fill='currentColor' mask={`url(#${id})`} />
		</svg>
	);
}

/** An icon button in the thread's header (32px, 12px corners, a 16px icon), named in its tooltip. */
function HeaderAction({ label, children, ...props }: React.ComponentProps<typeof Button> & { label: string }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button variant='ghost' size='icon' aria-label={label} className='size-8 rounded-button-md text-icon' {...props}>
					{children}
				</Button>
			</TooltipTrigger>
			<TooltipContent side='bottom' sideOffset={6}>
				{label}
			</TooltipContent>
		</Tooltip>
	);
}

/** One message: the avatar (32px), the name with their title and team under it, when on the right, then the text, under the name. */
function CommentMessage({ author, createdAt, content, quote }: Omit<CommentThreadMessage, "id">) {
	const time = formatRelativeDate(createdAt);
	return (
		// A line above each message; 16px in, 16px under the line; 4px between the name, the quote and the text (8px read
		// as a gap under a name with no role, centered on its 32px photo).
		<div data-slot='comment-message' className='flex flex-col gap-1 border-t border-border px-4 pt-4'>
			<div className='flex items-start gap-2'>
				<div className='flex min-w-0 flex-1 items-center gap-2'>
					<Avatar>
						{author.avatarSrc ? <AvatarImage src={author.avatarSrc} alt='' /> : null}
						<AvatarFallback>{initials(author.name)}</AvatarFallback>
					</Avatar>
					<div className='flex min-w-0 flex-col'>
						<span className='truncate text-sm font-semibold text-foreground'>{author.name}</span>
						{author.role ? <span className='truncate text-xs text-muted-foreground'>{author.role}</span> : null}
					</div>
				</div>
				<time dateTime={createdAt} title={time.title} className='shrink-0 text-xs text-muted-foreground'>
					{time.label}
				</time>
			</div>
			{/* Under the name: 40px in, past the avatar and its gap. */}
			{quote ? <CommentQuote text={quote} className='ms-10' /> : null}
			<div className='ps-10 text-sm whitespace-pre-line text-foreground'>{content}</div>
		</div>
	);
}

type CommentThreadProps = Omit<React.ComponentProps<"div">, "title"> & {
	/** The header's title. */
	title?: string;
	/** The comment, then its replies, oldest first. */
	messages: CommentThreadMessage[];
	/** Marked as resolved: the header's check is solid green, and selecting it reopens it. */
	resolved?: boolean;
	/** Resolving and reopening. Without it, no check in the header. */
	onResolvedChange?: (resolved: boolean) => void;
	/** "Delete comment", in the header's "⋯" menu. Pass it only for a comment she can delete (her own); without it, no "⋯". */
	onDelete?: () => void;
	/** The box to reply, at the bottom. Without it, the thread is read-only. */
	reply?: Omit<CommentBoxProps, "label" | "placeholder" | "autoFocus" | "className"> & { placeholder?: string };
};

/**
 * A comment's thread (Figma "Sates=Replied" and "Resolved"): "Comment" with resolve and "⋯" on its right, each message
 * after a line, then the box to reply.
 */
function CommentThread({ title = "Comment", messages, resolved = false, onResolvedChange, onDelete, reply, className, ...props }: CommentThreadProps) {
	const { prefersReducedMotion } = useMotionPreference();
	// "Mark as resolved" doesn't resolve it at once: the check turns solid green with "Marked as resolved" beside it (Confirm),
	// held for `motionDuration.confirmHold`, then `onResolvedChange(true)` (where the app closes the thread). Closed sooner,
	// it's still resolved.
	const [confirming, setConfirming] = React.useState(false);
	const resolveRef = React.useRef(onResolvedChange);
	resolveRef.current = onResolvedChange;
	const pending = React.useRef(false);
	React.useEffect(() => {
		if (!confirming) return;
		pending.current = true;
		const timer = window.setTimeout(() => {
			pending.current = false;
			setConfirming(false);
			resolveRef.current?.(true);
		}, motionDuration.confirmHold * 1000);
		return () => window.clearTimeout(timer);
	}, [confirming]);
	React.useEffect(
		() => () => {
			if (pending.current) resolveRef.current?.(true);
		},
		[],
	);
	return (
		<div
			data-slot='comment-thread'
			data-resolved={resolved || undefined}
			// 12px between the header and each part, each part after its own line.
			className={cn("flex flex-col gap-3", !reply && "pb-4", className)}
			{...props}
		>
			{/* 14px above, 16px in on the left, 10px on the right; the 32px buttons sit on the title's 20px line. */}
			<div className='flex h-5 items-center gap-2 ps-4 pe-2.5 pt-3.5 box-content'>
				<span className='min-w-0 flex-1 truncate text-sm font-medium text-foreground'>{title}</span>
				<div className='-my-1.5 flex items-center'>
					{onResolvedChange ? (
						confirming ? (
							// The confirmation: "Marked as resolved" comes in beside the check (Reveal), which swaps to solid green and
							// bumps once (Confirm), where the button was. Announced; nothing to select while it holds.
							<span role='status' className='flex items-center text-sm font-medium text-success'>
								<motion.span variants={prefersReducedMotion ? fadeVariants : revealVariants} initial='initial' animate='animate'>
									Marked as resolved
								</motion.span>
								<motion.span
									className='flex size-8 items-center justify-center'
									variants={prefersReducedMotion ? iconSwapReducedVariants : iconSwapVariants}
									initial='hidden'
									animate='shown'
								>
									<motion.span className='flex' {...(prefersReducedMotion ? {} : confirmPattern)}>
										<CircleCheckSolid className='size-4' />
									</motion.span>
								</motion.span>
							</span>
						) : resolved ? (
							<HeaderAction label='Reopen' onClick={() => onResolvedChange(false)}>
								<CircleCheckSolid className='text-success' />
							</HeaderAction>
						) : (
							<HeaderAction label='Mark as resolved' onClick={() => setConfirming(true)}>
								<CircleCheck aria-hidden />
							</HeaderAction>
						)
					) : resolved ? (
						// Read-only: the solid check still says it's resolved.
						<span className='flex size-8 items-center justify-center' role='img' aria-label='Resolved'>
							<CircleCheckSolid className='size-4 text-success' />
						</span>
					) : null}
					{onDelete ? (
						<DropdownMenu>
							<Tooltip>
								<TooltipTrigger asChild>
									<DropdownMenuTrigger asChild>
										<Button variant='ghost' size='icon' aria-label='More actions' className='size-8 rounded-button-md text-icon'>
											<Ellipsis aria-hidden />
										</Button>
									</DropdownMenuTrigger>
								</TooltipTrigger>
								<TooltipContent side='bottom' sideOffset={6}>
									More actions
								</TooltipContent>
							</Tooltip>
							<DropdownMenuContent align='end'>
								<DropdownMenuItem variant='destructive' onSelect={onDelete}>
									<Trash2 aria-hidden />
									Delete comment
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					) : null}
				</div>
			</div>
			{messages.map(({ id, ...message }) => (
				<CommentMessage key={id} {...message} />
			))}
			{reply ? (
				<CommentBox
					label='Reply'
					placeholder={reply.placeholder ?? "Reply"}
					autoFocus={false}
					onSubmit={reply.onSubmit}
					mentionable={reply.mentionable}
					className='border-t border-border'
				/>
			) : null}
		</div>
	);
}

export { CircleCheckSolid, CircleXSolid, CommentBox, CommentQuote, CommentText, CommentThread, type CommentAuthor, type CommentBoxProps, type CommentThreadMessage, type CommentThreadProps };
