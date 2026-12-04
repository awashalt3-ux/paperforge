import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[12.5px] font-medium transition-[background-color,border-color,color,box-shadow,opacity] duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-1 focus-visible:ring-offset-background [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(9,9,12,0.16)] hover:bg-primary/88 active:bg-primary/95",
        destructive:
          "bg-destructive text-destructive-foreground shadow-[0_1px_2px_rgba(9,9,12,0.16)] hover:bg-destructive/90",
        outline:
          "border border-border bg-card text-foreground shadow-[0_1px_2px_rgba(9,9,12,0.04)] hover:bg-accent hover:border-border",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/70",
        ghost: "text-foreground hover:bg-accent hover:text-accent-foreground",
        link: "text-info underline-offset-4 hover:underline",
        soft: "bg-[hsl(var(--info))]/10 text-[hsl(var(--info))] hover:bg-[hsl(var(--info))]/15",
        invert:
          "bg-foreground text-background hover:bg-foreground/90 shadow-sm",
      },
      size: {
        default: "h-8 px-3 py-1.5",
        sm: "h-7 rounded-md px-2.5 text-[11.5px]",
        xs: "h-6 rounded px-2 text-[10.5px] [&_svg]:size-3.5",
        lg: "h-10 rounded-lg px-4 text-[13px]",
        icon: "size-8",
        "icon-sm": "size-7 rounded-md",
        "icon-xs": "size-6 rounded [&_svg]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
