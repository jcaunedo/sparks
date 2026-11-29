import * as React from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { AnimatePresence, motion } from "motion/react";

import { fadeVariants, popoverVariants, useMotionPreference } from "@/lib/motion";
import { cn } from "@/lib/utils";

/*
 * shadcn/ui's Popover (new-york-v4) on Radix. Corners from sparks.ds: radius/menu/container (16px, `rounded-menu`), instead of
 * shadcn's rounded-md. Not in sparks.ds as a component yet.
 */

/** Whether the popover is open, for `PopoverContent` to play its way out before it unmounts (MOTION.md → Popovers). */
const PopoverOpenContext = React.createContext(false);

/** A panel that opens from a trigger (`Popover` > `PopoverTrigger` + `PopoverContent`), e.g. the concept's "Share". */
function Popover({ open: openProp, defaultOpen = false, onOpenChange, ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
	// Controlled or not, it knows whether it's open, so its content can animate out instead of vanishing (as Dialog).
	const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
	const open = openProp ?? uncontrolledOpen;
	const setOpen = (next: boolean) => {
		if (openProp === undefined) setUncontrolledOpen(next);
		onOpenChange?.(next);
	};
	return (
		<PopoverOpenContext.Provider value={open}>
			<PopoverPrimitive.Root data-slot='popover' open={open} onOpenChange={setOpen} {...props} />
		</PopoverOpenContext.Provider>
	);
}

function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
	return <PopoverPrimitive.Trigger data-slot='popover-trigger' {...props} />;
}

function PopoverContent({
	className,
	align = "center",
	side = "bottom",
	sideOffset = 4,
	children,
	...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
	const open = React.useContext(PopoverOpenContext);
	const { prefersReducedMotion } = useMotionPreference();
	// Mounted while it plays out (`forceMount`): it slides 8px from its trigger and grows in from 98% at the trigger's side
	// as it fades in, then the reverse, shorter, as it closes (`popoverVariants`, `custom` the side; MOTION.md → Popovers). Motion's `scale` is on `transform`, so a
	// `translate-*` class on it (Publish's, over its button) adds to it. Reduced motion: it just fades.
	return (
		<AnimatePresence>
			{open ? (
				<PopoverPrimitive.Portal forceMount>
					<PopoverPrimitive.Content
						forceMount
						asChild
						data-slot='popover-content'
						align={align}
						side={side}
						sideOffset={sideOffset}
						className={cn(
							"z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-menu border bg-popover p-4 text-popover-foreground shadow-2xl outline-hidden",
							className,
						)}
						{...props}
					>
						<motion.div
							variants={prefersReducedMotion ? fadeVariants : popoverVariants}
							custom={side}
							initial='initial'
							animate='animate'
							exit='exit'
						>
							{children}
						</motion.div>
					</PopoverPrimitive.Content>
				</PopoverPrimitive.Portal>
			) : null}
		</AnimatePresence>
	);
}

function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
	return <PopoverPrimitive.Anchor data-slot='popover-anchor' {...props} />;
}

function PopoverHeader({ className, ...props }: React.ComponentProps<"div">) {
	return <div data-slot='popover-header' className={cn("flex flex-col gap-1 text-sm", className)} {...props} />;
}

function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">) {
	return <div data-slot='popover-title' className={cn("font-medium", className)} {...props} />;
}

function PopoverDescription({ className, ...props }: React.ComponentProps<"p">) {
	return <p data-slot='popover-description' className={cn("text-muted-foreground", className)} {...props} />;
}

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor, PopoverHeader, PopoverTitle, PopoverDescription };
