import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// shadcn/ui Button (new-york), added for #1342. The registry version renders
// through Radix Slot for `asChild`; that package is not in this app, so this
// copy is the plain <button> half. Add @radix-ui/react-slot before reaching
// for asChild.
//
// Every variant but `link` presses in (.motion-press in globals.css): a
// text link that shrinks reads as a glitch, not a tap.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "motion-press bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "motion-press bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline: "motion-press border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary: "motion-press bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "motion-press hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  )
)
Button.displayName = "Button"

export { Button, buttonVariants }
