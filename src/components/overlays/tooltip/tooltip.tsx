import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";

import { motionDuration } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Shares the open delay between tooltips. Optional: every `Tooltip` brings its own. Every tooltip waits
 * `motionDuration.tooltipDelay` (1s) under the pointer before it shows, a general rule (DESIGN.md → "Icon buttons have
 * a tooltip"); keyboard focus shows it at once (Radix), other focus doesn't (`TooltipTrigger`).
 */
function TooltipProvider({ delayDuration = motionDuration.tooltipDelay * 1000, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
	return <TooltipPrimitive.Provider data-slot='tooltip-provider' delayDuration={delayDuration} {...props} />;
}

/** A short label for a control, on hover and keyboard focus (shadcn's Tooltip on Radix). Wraps its own provider. */
function Tooltip({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>) {
	return (
		<TooltipProvider>
			<TooltipPrimitive.Root data-slot='tooltip' {...props} />
		</TooltipProvider>
	);
}

/**
 * Focus shows the tooltip only when it comes from the keyboard (`:focus-visible`): focus moved by the app after a click
 * (e.g. onto "Exit full screen" as full screen opens) doesn't, so a tooltip never shows unasked. Under the pointer it
 * still shows after the delay (DESIGN.md → "Tooltips open on keyboard focus only").
 */
function TooltipTrigger({ onFocus, ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
	return (
		<TooltipPrimitive.Trigger
			data-slot='tooltip-trigger'
			onFocus={(event) => {
				onFocus?.(event);
				let keyboard = true;
				try {
					keyboard = event.currentTarget.matches(":focus-visible");
				} catch {
					// A browser without `:focus-visible`: Radix's own behavior.
				}
				// Radix skips opening it when the event is already handled.
				if (!keyboard) event.preventDefault();
			}}
			{...props}
		/>
	);
}

function TooltipContent({ className, sideOffset = 0, children, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content>) {
	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Content
				data-slot='tooltip-content'
				sideOffset={sideOffset}
				className={cn(
					"z-50 w-fit origin-(--radix-tooltip-content-transform-origin) animate-in rounded-md bg-foreground px-3 py-1.5 text-xs text-balance text-background fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
					className,
				)}
				{...props}
			>
				{children}
				<TooltipPrimitive.Arrow className='z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground' />
			</TooltipPrimitive.Content>
		</TooltipPrimitive.Portal>
	);
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
