import { cn } from "../../lib/cn";
export function Label({ className, ...props }) {
    return (<label className={cn("block text-sm font-semibold text-[var(--text)]", className)} {...props}/>);
}
