import type { ComponentPropsWithoutRef } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

/** solid: 제출 버튼, banner: 랜딩 화면 띠 배너 */
type CtaVariant = "solid" | "banner";

const VARIANT_CLASS: Record<CtaVariant, string> = {
  solid:
    "rounded-xl px-6 py-3.5 text-[clamp(14px,3.9cqw,20px)] shadow-[0_6px_16px_-6px_var(--event-primary)] active:scale-[0.99] short:py-2.5 short:text-[clamp(13px,3.6cqw,17px)]",
  banner:
    "rounded-md px-4 py-3.5 text-[clamp(15px,4.3cqw,23px)] active:scale-[0.99] short:py-3",
};

const baseClassName =
  "block w-full bg-event-primary text-center font-bold text-event-primary-foreground transition-[opacity,transform] duration-150 hover:opacity-90 disabled:pointer-events-none disabled:opacity-50";

type LinkCtaProps = {
  href: string;
  disabled?: boolean;
  variant?: CtaVariant;
  className?: string;
  children: React.ReactNode;
};
type ButtonCtaProps = { href?: undefined; variant?: CtaVariant } & ComponentPropsWithoutRef<"button">;

/** 고객 화면 primary CTA */
export function EventCtaButton(props: LinkCtaProps | ButtonCtaProps) {
  if (props.href) {
    const { href, disabled, variant = "solid", className, children } = props;
    const classes = cn(baseClassName, VARIANT_CLASS[variant], className);
    if (disabled) {
      // <Link> 에는 disabled 가 없어 비활성 상태는 span 으로 렌더링한다.
      return (
        <span aria-disabled="true" className={cn(classes, "pointer-events-none opacity-50")}>
          {children}
        </span>
      );
    }
    return (
      <Link to={href} className={classes}>
        {children}
      </Link>
    );
  }
  const { className, variant = "solid", ...buttonProps } = props;
  return (
    <button
      type="button"
      className={cn(baseClassName, VARIANT_CLASS[variant], className)}
      {...buttonProps}
    />
  );
}
