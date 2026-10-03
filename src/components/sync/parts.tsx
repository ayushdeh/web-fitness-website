import { Fragment, type AnchorHTMLAttributes, type ReactNode } from "react";

import { CopyButton } from "./Copy";

/* Small server-rendered pieces shared by the Sync page's cards. */

/** A number inside a sentence, set in the numeral face. */
export function N({ children }: { children: ReactNode }) {
  return <span className="num text-[1.12em]">{children}</span>;
}

/** A menu path or a button name inside an instruction. */
export function Ui({ children }: { children: ReactNode }) {
  return <strong className="font-black">{children}</strong>;
}

interface AnchorButtonProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className"> {
  href: string;
  tone?: "card" | "arcade";
  size?: "sm" | "md";
  block?: boolean;
  children: ReactNode;
}

/**
 * The kit's plated button on a plain anchor. Used where the browser must do a full navigation:
 * app deep links (custom URL schemes) and the OAuth hand-off, neither of which is a page of this site.
 */
export function AnchorButton({ href, tone = "card", size = "md", block = false, children, ...rest }: AnchorButtonProps) {
  return (
    <a href={href} className={`btn ${tone === "card" ? "" : `btn-${tone}`} ${size === "sm" ? "btn-sm" : ""} ${block ? "flex w-full" : ""}`} {...rest}>
      <span className="btn-face">{children}</span>
    </a>
  );
}

/** A numbered how-to list. Each item is one action. */
export function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3">
          <span className="num mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-edge bg-well text-[14px] text-text" aria-hidden="true">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1 leading-snug">{item}</div>
        </li>
      ))}
    </ol>
  );
}

interface CodeRowProps {
  /** What this value is, e.g. "Webhook URL". */
  label: string;
  /** What is shown. Secrets are shown masked. */
  display: string;
  /** What Copy puts on the clipboard. Defaults to what is shown. */
  value?: string;
}

/** A labelled value to paste into an app, with a copy control. */
export function CodeRow({ label, display, value }: CodeRowProps) {
  return (
    <div className="well mt-2 flex items-center gap-1 py-1 pl-3 pr-0.5 text-text">
      <div className="min-w-0 flex-1 py-1">
        <div className="label text-text-2">{label}</div>
        <code className="mt-0.5 block font-mono text-[13px] leading-snug [overflow-wrap:anywhere]">
          {/* Let long addresses wrap after a slash rather than mid-word. */}
          {display.split(/(?<=\/)/).map((part, index) => (
            <Fragment key={index}>
              {part}
              <wbr />
            </Fragment>
          ))}
        </code>
      </div>
      <CopyButton value={value ?? display} label={`Copy ${label.toLowerCase()}`} />
    </div>
  );
}
