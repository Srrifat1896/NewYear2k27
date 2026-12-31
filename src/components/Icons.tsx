import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type IconProps = ComponentPropsWithoutRef<'svg'>;

function IconBase({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function SparkleIcon(props: IconProps) {
  return (
    <IconBase stroke="none" {...props}>
      <path
        d="M12 1.7c.58 5.6 3.93 8.95 9.53 9.53-5.6.58-8.95 3.93-9.53 9.53-.58-5.6-3.93-8.95-9.53-9.53C8.07 10.65 11.42 7.3 12 1.7Z"
        fill="currentColor"
      />
    </IconBase>
  );
}

export function SparklesIcon(props: IconProps) {
  return (
    <IconBase stroke="none" {...props}>
      <path
        d="M10 2.2c.42 4.05 2.83 6.46 6.88 6.88-4.05.42-6.46 2.83-6.88 6.88-.42-4.05-2.83-6.46-6.88-6.88C7.17 8.66 9.58 6.25 10 2.2Z"
        fill="currentColor"
      />
      <path
        d="M18.4 13.6c.22 2.13 1.49 3.4 3.62 3.62-2.13.22-3.4 1.49-3.62 3.62-.22-2.13-1.49-3.4-3.62-3.62 2.13-.22 3.4-1.49 3.62-3.62Z"
        fill="currentColor"
        opacity="0.75"
      />
      <path
        d="M18.2 2.1c.15 1.45 1.02 2.32 2.47 2.47-1.45.15-2.32 1.02-2.47 2.47-.15-1.45-1.02-2.32-2.47-2.47 1.45-.15 2.32-1.02 2.47-2.47Z"
        fill="currentColor"
        opacity="0.6"
      />
    </IconBase>
  );
}

export function VolumeOnIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9.5v5h3.2l4.3 3.6V5.9L7.2 9.5H4Z" />
      <path d="M15 9a4.4 4.4 0 0 1 0 6" />
      <path d="M17.8 6.4a8 8 0 0 1 0 11.2" />
    </IconBase>
  );
}

export function VolumeOffIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9.5v5h3.2l4.3 3.6V5.9L7.2 9.5H4Z" />
      <path d="m16 9.5 4.5 5M20.5 9.5l-4.5 5" />
    </IconBase>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 5.5v13M15 5.5v13" strokeWidth={2.4} />
    </IconBase>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M8 5.2v13.6L19 12 8 5.2Z" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 12h15M13.5 6l6 6-6 6" />
    </IconBase>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4.5v15M6 13.5l6 6 6-6" />
    </IconBase>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 19.5v-15M6 10.5l6-6 6 6" />
    </IconBase>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
      <path d="M15.5 8.5V6.7a2 2 0 0 0-2-2H6.7a2 2 0 0 0-2 2v6.8a2 2 0 0 0 2 2h1.8" />
    </IconBase>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m4.5 12.6 5 5L19.8 6.8" strokeWidth={2.2} />
    </IconBase>
  );
}

export function LinkIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10.2 13.8a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L11.8 6.5" />
      <path d="M13.8 10.2a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.4-1.4" />
    </IconBase>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="18" cy="5.2" r="2.7" />
      <circle cx="6" cy="12" r="2.7" />
      <circle cx="18" cy="18.8" r="2.7" />
      <path d="m8.4 10.7 7.2-4.2M8.4 13.3l7.2 4.2" />
    </IconBase>
  );
}

export function WhatsAppIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M20.5 11.6a8.5 8.5 0 0 1-12.5 7.5l-4.5 1.2 1.2-4.3a8.5 8.5 0 1 1 15.8-4.4Z" />
      <path
        d="M8.9 8.2c.2-.4.4-.5.7-.5h.5c.2 0 .4 0 .6.5l.7 1.6c.1.3.1.5-.1.7l-.5.6c-.1.2-.2.3 0 .6.5.8 1.2 1.5 2.1 2 .3.2.5.1.6 0l.6-.6c.2-.2.4-.2.7-.1l1.6.8c.3.1.5.3.5.5 0 .7-.4 1.4-.9 1.7-.5.3-1.4.4-2.2.2-1.4-.3-2.9-1.1-4.1-2.3-1.1-1.1-1.9-2.5-2.2-3.8-.2-.7-.1-1.4.2-1.9Z"
        fill="currentColor"
        stroke="none"
      />
    </IconBase>
  );
}

export function BurstIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none" />
      <path d="M12 2.6v3.2M12 18.2v3.2M2.6 12h3.2M18.2 12h3.2M5.4 5.4l2.2 2.2M16.4 16.4l2.2 2.2M18.6 5.4l-2.2 2.2M7.6 16.4l-2.2 2.2" />
    </IconBase>
  );
}

export function ConfettiIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.1 19.9 8.9 7.1c3 3.2 5.7 5.9 8.9 8.9L4.1 19.9Z" />
      <path d="M13.8 4.3c.3 1.3 1.2 2.1 2.5 2.4M18.2 2.9c0 1.2.5 2.2 1.6 3M17.6 9.6c1-.5 2-.6 3.1-.4M14.4 2v2.4" />
    </IconBase>
  );
}

export function UserIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5.2 20c.7-3.5 3.4-5.4 6.8-5.4s6.1 1.9 6.8 5.4" />
    </IconBase>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 20.3S4 15.6 4 9.4a4.4 4.4 0 0 1 8-2.4 4.4 4.4 0 0 1 8 2.4c0 6.2-8 10.9-8 10.9Z" />
    </IconBase>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.9" />
    </IconBase>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </IconBase>
  );
}

export function StarsMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="stars-mark-gradient" x1="3" y1="3" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE4A3" />
          <stop offset="0.5" stopColor="#FF86C1" />
          <stop offset="1" stopColor="#7DE8FF" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.2c.9 8.2 5.6 12.9 13.8 13.8-8.2.9-12.9 5.6-13.8 13.8-.9-8.2-5.6-12.9-13.8-13.8C10.4 15.1 15.1 10.4 16 2.2Z"
        fill="url(#stars-mark-gradient)"
      />
      <path
        d="M25.2 3.6c.24 2.25 1.55 3.56 3.8 3.8-2.25.24-3.56 1.55-3.8 3.8-.24-2.25-1.55-3.56-3.8-3.8 2.25-.24 3.56-1.55 3.8-3.8Z"
        fill="#FFE4A3"
        opacity="0.85"
      />
    </svg>
  );
}
