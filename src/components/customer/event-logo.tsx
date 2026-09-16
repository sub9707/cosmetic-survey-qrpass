import { cn } from "@/lib/utils";
import type { EventSummary } from "@/types/event";

interface EventLogoProps {
  name: string;
  logo?: EventSummary["logo"];
  size?: "lg" | "sm";
}

/** 행사 로고 표시. logo 이미지가 있으면 그걸 쓰고, 없으면 이름을 텍스트로 보여준다. */
export function EventLogo({ name, logo, size = "lg" }: EventLogoProps) {
  if (logo) {
    return (
      <img
        src={logo.src}
        alt={name}
        width={logo.width}
        height={logo.height}
        className={cn(
          "mx-auto h-auto w-full",
          size === "lg" ? "max-w-96 md:max-w-[30rem] short:max-w-72" : "max-w-64 md:max-w-80 short:max-w-52",
        )}
      />
    );
  }

  return (
    <h1
      className={cn(
        "text-center leading-tight font-extrabold tracking-tight text-event-primary",
        size === "lg" ? "text-[32px]" : "text-[22px]",
      )}
    >
      {name}
    </h1>
  );
}
