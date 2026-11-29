import * as React from "react";
import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert } from "lucide-react";
import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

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
 * The toast in front, at the top: it slides down from above the window and, when it goes, slides back up out of it,
 * with no fade (MOTION.md → Toasts). Sonner's own move is only its height, fading as it goes, and it removes the toast
 * 200ms after it starts to leave, so its 400ms exit showed as half a fade. The exit stays under those 200ms.
 * `--toast-out`: the toast's height, the offset from the top and room for its shadow, so it starts and ends out of view.
 */
const toastMotion = {
	"--toast-out": `calc(-100% - var(--offset-top) - ${motionDistance.medium}px)`,
	"--toast-enter": `transform ${enterTransition.duration}s ${cssEase(enterTransition.ease)}, height ${standardTransition.duration}s, box-shadow ${standardTransition.duration}s`,
	"--toast-exit": `transform ${exitTransition.duration}s ${cssEase(exitTransition.ease)}`,
} as React.CSSProperties;

/*
 * Sonner's states, on the toast in front at the top: not shown yet (`mounted=false`) and leaving (`removed`, not swiped)
 * sit out of view, fully opaque; each state takes its own transition. `motion-safe:` keeps Sonner's reduced-motion rule
 * (no transition), so there it just appears and goes.
 */
const toastMotionClasses = [
	"data-[y-position=top]:data-[front=true]:data-[mounted=false]:[--y:translateY(var(--toast-out))]!",
	"data-[y-position=top]:data-[front=true]:data-[mounted=false]:opacity-100!",
	"data-[y-position=top]:data-[front=true]:data-[removed=true]:data-[swipe-out=false]:[--y:translateY(var(--toast-out))]!",
	"data-[y-position=top]:data-[front=true]:data-[removed=true]:data-[swipe-out=false]:opacity-100!",
	"motion-safe:data-[y-position=top]:data-[front=true]:data-[removed=false]:[transition:var(--toast-enter)]!",
	"motion-safe:data-[y-position=top]:data-[front=true]:data-[removed=true]:[transition:var(--toast-exit)]!",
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

/**
 * Where toasts show: mount it once, near the app's root, then call `toast("…")` (or `toast.success`, `toast.error`…)
 * from anywhere. A short confirmation that something happened, which goes away on its own.
 */
function Toaster({ toastOptions, style, ...props }: ToasterProps) {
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
			}}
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
				...toastOptions,
				classNames: {
					toast: `font-sans shadow-xl! gap-3! ${toastMotionClasses}`,
					title: "text-sm! font-semibold! text-foreground!",
					description: "text-sm! text-foreground!",
					actionButton: "h-7! rounded-md! bg-foreground! px-2.5! text-xs! font-semibold! text-background!",
					...toastOptions?.classNames,
				},
			}}
			{...props}
		/>
	);
}

export { Toaster, toast, type ToasterProps };
