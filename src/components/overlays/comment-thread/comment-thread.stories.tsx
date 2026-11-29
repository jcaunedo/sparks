import * as React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";

import type { PeopleOption } from "@/components/forms/people-list";

import { CommentBox, CommentQuote, CommentText, CommentThread, type CommentThreadMessage } from "./comment-thread";

// Made-up people, for the stories only.
const mentionable: PeopleOption[] = [
	{ id: "priya", kind: "person", name: "Priya Shah", detail: "UX team" },
	{ id: "marcus", kind: "person", name: "Marcus Lee", detail: "Engineering" },
	{ id: "catalog", kind: "department", name: "Catalog", detail: "4 people" },
];
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const messages: CommentThreadMessage[] = [
	{
		id: "c1",
		author: { name: "Priya Shah", role: "Product designer · UX team" },
		createdAt: ago(180),
		content: 'Lead with what they get: "See which parts fit your car" says why to add it.',
	},
	{ id: "c2", author: { name: "Robert Smith", role: "Engineer" }, createdAt: ago(2), content: "A reply" },
];

/** The popover's panel, as `PopoverContent` draws it (popover fill, border, 16px corners, shadow-2xl), 344px wide. */
function Panel({ children }: { children: React.ReactNode }) {
	return <div className='w-86 overflow-hidden rounded-menu border border-border bg-popover text-popover-foreground shadow-2xl'>{children}</div>;
}

/** A working thread: reply, resolve and reopen, delete. */
function ThreadDemo({ resolved: startResolved = false, own = true }: { resolved?: boolean; own?: boolean }) {
	const [thread, setThread] = React.useState(messages);
	const [resolved, setResolved] = React.useState(startResolved);
	const [deleted, setDeleted] = React.useState(false);
	if (deleted) return <p className='text-sm text-muted-foreground'>Deleted. Reload the story to bring it back.</p>;
	return (
		<Panel>
			<CommentThread
				messages={thread}
				resolved={resolved}
				onResolvedChange={setResolved}
				onDelete={own ? () => setDeleted(true) : undefined}
				reply={{
					mentionable,
					onSubmit: (text, mentions) => {
						setThread((current) => [
							...current,
							// Its tags as pills, as the box showed them.
							{ id: `r${current.length}`, author: { name: "Dana Morales", role: "Product manager" }, createdAt: new Date().toISOString(), content: <CommentText text={text} mentions={mentions} /> },
						]);
						// A reply reopens a resolved comment.
						setResolved(false);
					},
				}}
			/>
		</Panel>
	);
}

const meta = {
	title: "Overlays/Comment Thread",
	component: CommentThread,
	tags: ["autodocs"],
	parameters: { layout: "centered" },
	args: { messages },
} satisfies Meta<typeof CommentThread>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Figma "Sates=Default": the box to add a comment, empty; send at 30% until there's text. */
export const Default: Story = {
	render: () => (
		<Panel>
			<CommentBox mentionable={mentionable} autoFocus={false} onSubmit={() => {}} />
		</Panel>
	),
};

/** Figma "Sates=HasValue": type in it; send turns solid. Enter sends, Shift+Enter adds a line, "@" tags someone. */
export const HasValue: Story = {
	render: () => (
		<Panel>
			<CommentBox mentionable={mentionable} onSubmit={() => {}} />
		</Panel>
	),
};

/** A comment started from selected text: the text quoted above the box. */
export const WithQuote: Story = {
	render: () => (
		<Panel>
			<CommentQuote text='Add it once, and every part shows whether it fits.' className='mx-4 mt-4' />
			<CommentBox mentionable={mentionable} autoFocus={false} onSubmit={() => {}} />
		</Panel>
	),
};

/** Figma "Sates=Replied": the comment and its reply, resolve and "⋯" (her own comment: "Delete comment"), and the box to reply. */
export const Replied: Story = { render: () => <ThreadDemo /> };

/** Figma "Sates=Resolved": the check is solid green; selecting it reopens the comment, and so does a reply. */
export const Resolved: Story = { render: () => <ThreadDemo resolved /> };

/** Someone else's comment: no "⋯", since only her own can be deleted. */
export const NotHers: Story = { render: () => <ThreadDemo own={false} /> };

/** Read-only (e.g. a reviewer who can't reply): no resolve, no box; a resolved one still shows its solid check. */
export const ReadOnly: Story = {
	render: () => (
		<Panel>
			<CommentThread messages={messages} resolved />
		</Panel>
	),
};

/** Every state together. */
export const AllVariants: Story = {
	render: () => (
		<div className='flex flex-wrap items-start gap-6'>
			<div className='flex flex-col gap-6'>
				<Panel>
					<CommentBox mentionable={mentionable} autoFocus={false} onSubmit={() => {}} />
				</Panel>
				<Panel>
					<CommentQuote text='Add it once, and every part shows whether it fits.' className='mx-4 mt-4' />
					<CommentBox mentionable={mentionable} autoFocus={false} onSubmit={() => {}} />
				</Panel>
			</div>
			<ThreadDemo />
			<ThreadDemo resolved />
		</div>
	),
};
