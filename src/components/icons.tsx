import Svg, { Circle, Path, Polygon } from 'react-native-svg';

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
