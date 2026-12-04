import { LoaderCircle } from "lucide-react";
import { cn } from "../../lib/cn";
export function Spinner({ size = "md", className, }) {
    return (<LoaderCircle aria-hidden="true" className={cn("animate-spin", size === "sm" ? "size-4" : "size-6", className)}/>);
}
