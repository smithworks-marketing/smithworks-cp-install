import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faAngleRight,
  faArrowLeft,
  faArrowRight,
  faBars,
  faCalendar,
  faCaretLeft,
  faCaretRight,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faCircleArrowRight,
  faCircleXmark,
  faClock,
  faDownload,
  faEnvelope,
  faHeart,
  faLink,
  faLocationDot,
  faMagnifyingGlass,
  faPhone,
  faPlay,
  faPlus,
  faQuoteLeft,
  faStar,
  faUser,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

export const BUTTON_ICONS: { id: string; label: string; icon: IconDefinition }[] = [
  { id: "caret-right", label: "Caret right", icon: faCaretRight },
  { id: "caret-left", label: "Caret left", icon: faCaretLeft },
  { id: "arrow-right", label: "Arrow right", icon: faArrowRight },
  { id: "arrow-left", label: "Arrow left", icon: faArrowLeft },
  { id: "angle-right", label: "Angle right", icon: faAngleRight },
  { id: "chevron-right", label: "Chevron right", icon: faChevronRight },
  { id: "chevron-left", label: "Chevron left", icon: faChevronLeft },
  { id: "circle-arrow-right", label: "Circle arrow right", icon: faCircleArrowRight },
  { id: "plus", label: "Plus", icon: faPlus },
  { id: "check", label: "Check", icon: faCheck },
  { id: "play", label: "Play", icon: faPlay },
  { id: "phone", label: "Phone", icon: faPhone },
  { id: "envelope", label: "Envelope", icon: faEnvelope },
  { id: "calendar", label: "Calendar", icon: faCalendar },
  { id: "user", label: "User", icon: faUser },
  { id: "star", label: "Star", icon: faStar },
  { id: "heart", label: "Heart", icon: faHeart },
  { id: "download", label: "Download", icon: faDownload },
  { id: "link", label: "Link", icon: faLink },
  { id: "location", label: "Location", icon: faLocationDot },
  { id: "clock", label: "Clock", icon: faClock },
  { id: "search", label: "Search", icon: faMagnifyingGlass },
  { id: "menu", label: "Menu", icon: faBars },
  { id: "close", label: "Close", icon: faXmark },
  { id: "circle-xmark", label: "Close circle", icon: faCircleXmark },
  { id: "quote", label: "Quote", icon: faQuoteLeft },
];

export function iconById(id: string) {
  return BUTTON_ICONS.find((item) => item.id === id) || null;
}

export function IconMark({ id, label }: { id: string; label?: string }) {
  const found = iconById(id);
  if (!found) return null;
  const [width, height, , , path] = found.icon.icon;
  const d = Array.isArray(path) ? path.join(" ") : path;
  return (
    <svg className="sw-btn-icon" viewBox={`0 0 ${width} ${height}`} aria-hidden={label ? undefined : true} aria-label={label} focusable="false">
      <path fill="currentColor" d={d} />
    </svg>
  );
}
