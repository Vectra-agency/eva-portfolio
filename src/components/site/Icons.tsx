import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;

function Svg({ children, ...props }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="icon"
      {...props}
    >
      {children}
    </svg>
  );
}

export const UserIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
  </Svg>
);
export const NewsIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M7 8h4v4H7zM14 8h3m-3 4h3M7 16h10" />
  </Svg>
);
export const MicIcon = (p: P) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
  </Svg>
);
export const CameraIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 8h4l2-3h6l2 3h4v11H3z" />
    <circle cx="12" cy="13" r="3.5" />
  </Svg>
);
export const FrameIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="4" width="18" height="16" rx="1" />
    <rect x="7" y="8" width="10" height="8" />
  </Svg>
);
export const GradIcon = (p: P) => (
  <Svg {...p}>
    <path d="m2 9 10-5 10 5-10 5-10-5zm4 2v6q6 5 12 0v-6m4-2v7" />
  </Svg>
);
export const AwardIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="5" />
    <path d="m8 12-2 9 6-3 6 3-2-9" />
  </Svg>
);
export const FolderIcon = (p: P) => (
  <Svg {...p}>
    <path d="M3 7V5h6l2 2h10v3M3 7h8l2 3h9l-3 10H3z" />
  </Svg>
);
export const BriefcaseIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18" />
  </Svg>
);
/** Six dots: the handle an item is dragged by in the editor. */
export const GripIcon = (p: P) => (
  <Svg strokeWidth={2.6} {...p}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />
  </Svg>
);
/** Two opposite arrows: move to the other list. */
export const SwapIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8h14m-4-4 4 4-4 4M20 16H6m4-4-4 4 4 4" />
  </Svg>
);
export const HomeIcon = (p: P) => (
  <Svg {...p}>
    <path d="m3 11 9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />
  </Svg>
);
export const ChevronIcon = (p: P) => (
  <Svg {...p}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);
export const ArrowLeftIcon = (p: P) => (
  <Svg {...p}>
    <path d="M19 12H5m6-6-6 6 6 6" />
  </Svg>
);
export const ArrowUpRightIcon = (p: P) => (
  <Svg {...p}>
    <path d="M7 17 17 7M8 7h9v9" />
  </Svg>
);
export const ArrowUpIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 19V5m-6 6 6-6 6 6" />
  </Svg>
);
export const TrophyIcon = (p: P) => (
  <Svg {...p}>
    <path d="M7 3h10v7a5 5 0 0 1-10 0V3zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v5m-4 0h8" />
  </Svg>
);
export const CheckFileIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 3h9l5 5v13H5zM14 3v5h5m-11 7 3 3 5-6" />
  </Svg>
);
export const MailIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 6 9 7 9-7" />
  </Svg>
);
export const LinkedinIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <path d="M7 10v7m0-10h.01M11 17v-7m0 3a3 3 0 0 1 6 0v4" />
  </Svg>
);
export const UsersIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="9" cy="8" r="3" />
    <path d="M2 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m1 3a6 6 0 0 1 4 6" />
  </Svg>
);
export const SendIcon = (p: P) => (
  <Svg {...p}>
    <path d="m21 3-9 18-2-8-8-2z" />
    <path d="m21 3-11 10" />
  </Svg>
);
export const InstagramIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <path d="M17.5 6.5h.01" />
  </Svg>
);
export const GlobeIcon = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </Svg>
);
export const PhoneIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z" />
  </Svg>
);
export const LinkIcon = (p: P) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1m2 4a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />
  </Svg>
);
export const FileIcon = (p: P) => (
  <Svg {...p}>
    <path d="M5 3h9l5 5v13H5zM14 3v5h5M8 12h8m-8 4h8" />
  </Svg>
);
export const DownloadIcon = (p: P) => (
  <Svg {...p}>
    <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
  </Svg>
);
export const CloseIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const MenuIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 8h16M4 16h16" />
  </Svg>
);
export const PrevIcon = (p: P) => (
  <Svg {...p}>
    <path d="m15 6-6 6 6 6" />
  </Svg>
);

export const GamepadIcon = (p: P) => (
  <Svg {...p}>
    <path d="M6.5 7h11a4 4 0 0 1 3.9 4.9l-1 4.4a2.6 2.6 0 0 1-4.5 1.2L14.3 16H9.7l-1.6 1.5a2.6 2.6 0 0 1-4.5-1.2l-1-4.4A4 4 0 0 1 6.5 7Z" />
    <path d="M8 10v3M6.5 11.5h3" />
    <circle cx="15.5" cy="10.8" r=".6" fill="currentColor" />
    <circle cx="17.2" cy="12.6" r=".6" fill="currentColor" />
  </Svg>
);
export const PenIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z" />
    <path d="m13.5 6.5 4 4" />
  </Svg>
);
export const EyeIcon = (p: P) => (
  <Svg {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
);
export const EyeOffIcon = (p: P) => (
  <Svg {...p}>
    <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-2.9 3.7M6.2 7.2C3.9 8.8 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.6 4.6-1.4" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
  </Svg>
);
export const PlayIcon = (p: P) => (
  <Svg {...p}>
    <path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" stroke="none" />
  </Svg>
);
export const CodeIcon = (p: P) => (
  <Svg {...p}>
    <path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" />
  </Svg>
);
export const StoreIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5V20h16V9.5M4 9.5h16" />
    <path d="M9.5 20v-5h5v5" />
  </Svg>
);
export const ImageIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m21 16-5-5-9 8.5" />
  </Svg>
);
export const QuoteIcon = (p: P) => (
  <Svg {...p}>
    <path d="M9.5 7H6a2 2 0 0 0-2 2v3h5.5V7ZM9.5 12c0 3-1.5 4.5-4 5M20 7h-3.5a2 2 0 0 0-2 2v3H20V7ZM20 12c0 3-1.5 4.5-4 5" />
  </Svg>
);
export const ChartIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
  </Svg>
);
export const TableIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="4.5" width="18" height="15" rx="2" />
    <path d="M3 10h18M3 15h18M10 4.5v15" />
  </Svg>
);
export const TextIcon = (p: P) => (
  <Svg {...p}>
    <path d="M4 6h16M4 11h16M4 16h10" />
  </Svg>
);
export const VideoIcon = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="6" width="13" height="12" rx="2" />
    <path d="m16 10.5 5-3v9l-5-3" />
  </Svg>
);

export function CategoryIcon({ index }: { index: number }) {
  switch (index % 4) {
    case 1:
      return <MicIcon />;
    case 2:
      return <CameraIcon />;
    case 3:
      return <FrameIcon />;
    default:
      return <NewsIcon />;
  }
}

export function ContactIcon({ type }: { type: string }) {
  switch (type) {
    case "email":
      return <MailIcon />;
    case "linkedin":
      return <LinkedinIcon />;
    case "remember":
      return <UsersIcon />;
    case "telegram":
      return <SendIcon />;
    case "instagram":
      return <InstagramIcon />;
    case "website":
      return <GlobeIcon />;
    case "phone":
      return <PhoneIcon />;
    case "github":
      return <CodeIcon />;
    case "itch":
    case "steam":
      return <GamepadIcon />;
    case "portfolio":
      return <PenIcon />;
    default:
      return <LinkIcon />;
  }
}

/** A store's or a platform's button on a game page. */
export function PlatformIcon({ type }: { type: string }) {
  switch (type) {
    case "steam":
    case "itch":
    case "vkplay":
      return <GamepadIcon />;
    case "googleplay":
    case "appstore":
    case "rustore":
      return <StoreIcon />;
    case "web":
      return <GlobeIcon />;
    default:
      return <LinkIcon />;
  }
}
