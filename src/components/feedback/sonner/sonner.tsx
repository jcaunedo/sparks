import * as React from "react";
import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert, X } from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/overlays/tooltip";
import { enterTransition, exitTransition, motionDistance, standardTransition } from "@/lib/motion";

/*
 * shadcn/ui's Sonner (new-york-v4), on `sonner`. Without next-themes: the theme follows `.dark` on the page, as the tokens
 * do. Drawn on the popover tokens with the menus' corners (`rounded-menu`, 16px) and `shadow-xl`, in Figtree (Sonner
 * brings its own system font otherwise). Not in sparks.ds yet.
 */

/** A transition's curve as CSS: `[0.16, 1, 0.3, 1]` → `cubic-bezier(0.16, 1, 0.3, 1)`. */
function cssEase(ease: unknown) {
	return Array.isArray(ease) ? `cubic-bezier(${ease.join(", ")})` : "ease";
}

/*
 * The toast in front comes in from the window's edge it sits by and goes back out of it, with no fade (MOTION.md →
 * Toasts): at the top it slides down from above the window and back up; at the bottom, up from below it and back
 * down. Sonner's own move is only its height, fading as it goes, and it removes the toast 200ms after it starts to
 * leave, so its 400ms exit showed as half a fade. The exit stays under those 200ms.
 * `--toast-out-top` / `--toast-out-bottom`: the toast's height, the offset from that edge and room for its shadow
 * (which falls mostly below it), so it starts and ends out of view.
 */
const toastMotion = {
	"--toast-out-top": `calc(-100% - var(--offset-top) - ${motionDistance.medium}px)`,
	"--toast-out-bottom": `calc(100% + var(--offset-bottom) + ${motionDistance.large}px)`,
	"--toast-enter": `transform ${enterTransition.duration}s ${cssEase(enterTransition.ease)}, height ${standardTransition.duration}s, box-shadow ${standardTransition.duration}s`,
	"--toast-exit": `transform ${exitTransition.duration}s ${cssEase(exitTransition.ease)}`,
} as React.CSSProperties;

/*
 * Sonner's states, on the toast in front: not shown yet (`mounted=false`) and leaving (`removed`, not swiped) sit out
 * of view past its edge, fully opaque; each state takes its own transition. `motion-safe:` keeps Sonner's
 * reduced-motion rule (no transition), so there it just appears and goes. Written out in full so Tailwind finds them.
 */
const toastMotionClasses = [
	"data-[y-position=top]:data-[front=true]:data-[mounted=false]:[--y:translateY(var(--toast-out-top))]!",
	"data-[y-position=top]:data-[front=true]:data-[removed=true]:data-[swipe-out=false]:[--y:translateY(var(--toast-out-top))]!",
	"data-[y-position=bottom]:data-[front=true]:data-[mounted=false]:[--y:translateY(var(--toast-out-bottom))]!",
	"data-[y-position=bottom]:data-[front=true]:data-[removed=true]:data-[swipe-out=false]:[--y:translateY(var(--toast-out-bottom))]!",
	"data-[front=true]:data-[mounted=false]:opacity-100!",
	"data-[front=true]:data-[removed=true]:data-[swipe-out=false]:opacity-100!",
	"motion-safe:data-[front=true]:data-[removed=false]:[transition:var(--toast-enter)]!",
	"motion-safe:data-[front=true]:data-[removed=true]:[transition:var(--toast-exit)]!",
].join(" ");

/** Whether the page is in dark mode (`.dark` on `<html>`), kept up to date. */
function useDarkClass() {
	const [dark, setDark] = React.useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
	React.useEffect(() => {
		const root = document.documentElement;
		const observer = new MutationObserver(() => setDark(root.classList.contains("dark")));
		observer.observe(root, { attributes: true, attributeFilter: ["class"] });
		return () => observer.disconnect();
	}, []);
	return dark;
}

/*
 * The × to close it, last in the row (after the action), as InlineAlert's: a 24px ghost icon button, 12px icon,
 * `icon-subtle`, named in a tooltip. Sonner renders the button itself, absolute on the toast's corner and first in the
 * row; these put it back in the row, last. Its tooltip's trigger fills the button, so it opens under the pointer;
 * keyboard focus is on Sonner's button, which carries the name (`closeButtonAriaLabel`).
 */
const closeButtonClasses = [
	"static! order-last! transform-none! size-6! shrink-0! rounded-button-xs! border-0! bg-transparent! text-icon-subtle!",
	"hover:bg-accent! hover:text-icon! focus-visible:shadow-none! focus-visible:ring-2! focus-visible:ring-ring!",
].join(" ");

/**
 * Where toasts show: mount it once, near the app's root, then call `toast("…")` (or `toast.success`, `toast.error`…)
 * from anywhere. A short confirmation that something happened, which goes away on its own, or with its ×
 * (`closeButton`, on by default).
 */
function Toaster({ toastOptions, style, closeButton = true, ...props }: ToasterProps) {
	const dark = useDarkClass();
	return (
		<Sonner
			theme={dark ? "dark" : "light"}
			className='toaster group'
			icons={{
				// Each kind's icon in its tone's color, as InlineAlert's.
				success: <CircleCheck className='size-4 text-success' />,
				info: <Info className='size-4 text-info' />,
				warning: <TriangleAlert className='size-4 text-warning' />,
				error: <OctagonX className='size-4 text-destructive' />,
				loading: <LoaderCircle className='size-4 animate-spin motion-reduce:animate-none' />,
				close: (
					<Tooltip>
						<TooltipTrigger asChild>
							<span className='grid size-full place-items-center'>
								<X aria-hidden className='size-3' />
							</span>
						</TooltipTrigger>
						<TooltipContent side='bottom' sideOffset={6}>
							Dismiss
						</TooltipContent>
					</Tooltip>
				),
			}}
			closeButton={closeButton}
			style={
				{
					"--normal-bg": "var(--popover)",
					"--normal-text": "var(--popover-foreground)",
					"--normal-border": "var(--border)",
					"--border-radius": "var(--radius-menu)",
					...toastMotion,
					...style,
				} as React.CSSProperties
			}
			toastOptions={{
				closeButtonAriaLabel: "Dismiss",
				...toastOptions,
				classNames: {
					// 8px apart: the icon (without Sonner's own margins) and the text, the text and the action, the action and the ×.
					toast: `font-sans shadow-xl! gap-2! ${toastMotionClasses}`,
					icon: "m-0!",
					title: "text-sm! font-semibold! text-foreground!",
					description: "text-sm! text-foreground!",
					actionButton: "h-7! rounded-md! bg-foreground! px-2.5! text-xs! font-semibold! text-background!",
					closeButton: closeButtonClasses,
					...toastOptions?.classNames,
				},
			}}
			{...props}
		/>
	);
}

export { Toaster, toast, type ToasterProps };
