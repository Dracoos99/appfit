import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';

// The app's own icons, drawn for it with the grammar of docs/05-estilos.md: a 24 × 24 grid,
// 2 px stroke, round caps and joins, no fill, in the color of the text next to them.

type IconProps = {
  color: string;
  size?: number;
  /** Required when the icon is alone; next to its text it is hidden from screen readers. */
  accessibilityLabel?: string;
};

function IconFrame({
  color,
  size = 16,
  accessibilityLabel,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel === undefined ? 'no-hide-descendants' : 'yes'}
    >
      {children}
    </Svg>
  );
}

/** Attention. */
export function AlertTriangleIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <Path d="M12 9v4.5" />
      <Path d="M12 17.2v.1" />
    </IconFrame>
  );
}

/** Critical, or an error. */
export function AlertOctagonIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Polygon points="8.2 2.5 15.8 2.5 21.5 8.2 21.5 15.8 15.8 21.5 8.2 21.5 2.5 15.8 2.5 8.2" />
      <Path d="M12 7.5v5" />
      <Path d="M12 16.2v.1" />
    </IconFrame>
  );
}

/** Correct. */
export function CheckCircleIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Circle cx={12} cy={12} r={9.5} />
      <Path d="m8 12.4 2.8 2.8L16.2 9.8" />
    </IconFrame>
  );
}

/** Information. */
export function InfoIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Circle cx={12} cy={12} r={9.5} />
      <Path d="M12 11v5.5" />
      <Path d="M12 7.6v.1" />
    </IconFrame>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="m9 5 7 7-7 7" />
    </IconFrame>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="m15 5-7 7 7 7" />
    </IconFrame>
  );
}

/** The diary of the day ("Hoy"). */
export function TodayIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Rect x={3.5} y={5} width={17} height={15.5} rx={2.5} />
      <Path d="M3.5 10h17" />
      <Path d="M8 3v4" />
      <Path d="M16 3v4" />
      <Path d="M8 14.5h3" />
    </IconFrame>
  );
}

export function ProfileIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Circle cx={12} cy={8} r={4} />
      <Path d="M4.5 20.5c1.4-3.8 4.2-5.5 7.5-5.5s6.1 1.7 7.5 5.5" />
    </IconFrame>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M12 5v14" />
      <Path d="M5 12h14" />
    </IconFrame>
  );
}

/** Favorite. The state is also said with words, never by the color alone. */
export function StarIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Polygon points="12 3 14.8 8.8 21 9.6 16.5 13.9 17.6 20.1 12 17.1 6.4 20.1 7.5 13.9 3 9.6 9.2 8.8" />
    </IconFrame>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Rect x={8.5} y={8.5} width={12} height={12} rx={2.5} />
      <Path d="M15.5 5.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h.5" />
    </IconFrame>
  );
}

/** Scan a barcode: the corners of a viewfinder around a few bars. */
export function ScanIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M3.5 8V5.5a2 2 0 0 1 2-2H8" />
      <Path d="M16 3.5h2.5a2 2 0 0 1 2 2V8" />
      <Path d="M20.5 16v2.5a2 2 0 0 1-2 2H16" />
      <Path d="M8 20.5H5.5a2 2 0 0 1-2-2V16" />
      <Path d="M8 8v8" />
      <Path d="M12 8v8" />
      <Path d="M16 8v8" />
    </IconFrame>
  );
}

/** Settings: three sliders. */
export function SettingsIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M4 6h9" />
      <Path d="M17 6h3" />
      <Circle cx={15} cy={6} r={2} />
      <Path d="M4 12h3" />
      <Path d="M11 12h9" />
      <Circle cx={9} cy={12} r={2} />
      <Path d="M4 18h11" />
      <Path d="M19 18h1" />
      <Circle cx={17} cy={18} r={2} />
    </IconFrame>
  );
}

/** Progress: a rising line over a baseline. */
export function ProgressIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M3.5 20.5h17" />
      <Path d="m4.5 16 5-5.5 4 3.5 6-7" />
      <Path d="M15.5 7h4v4" />
    </IconFrame>
  );
}

/** Water: a drop. */
export function WaterIcon(props: IconProps) {
  return (
    <IconFrame {...props}>
      <Path d="M12 3.5c3.4 4.1 6 7.6 6 10.7a6 6 0 0 1-12 0c0-3.1 2.6-6.6 6-10.7Z" />
      <Path d="M9.2 14.6a2.9 2.9 0 0 0 2.6 2.8" />
    </IconFrame>
  );
}
