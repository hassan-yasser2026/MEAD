import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

export const iconNames = [
  'logo',
  'alarm', 'water', 'sun', 'medicine', 'run', 'book', 'coffee', 'apple',
  'moon', 'briefcase', 'target', 'music', 'home', 'clock', 'users', 'user',
  'shield', 'settings', 'logout', 'chevron', 'close', 'plus', 'sparkle',
  'calendar', 'bell', 'share', 'link', 'check', 'community', 'info',
] as const;

export type IconName = typeof iconNames[number];

export function Icon({
  name,
  size = 22,
  color = '#E76F36',
  strokeWidth = 2,
  filled = false,
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
}) {
  const common = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  let drawing;

  switch (name) {
    case 'logo':
      drawing = <><Circle cx="7" cy="5" r="1.7" fill={color} /><Circle cx="17" cy="5" r="1.7" fill={color} /><Path d="M4.7 19V11a2.8 2.8 0 0 1 4.7-2l2.6 2.4 2.6-2.4a2.8 2.8 0 0 1 4.7 2v8" {...common} strokeWidth={3.1} /><Path d="m9.5 16 1.7 1.7 3.6-3.8" {...common} strokeWidth={1.8} /></>;
      break;
    case 'alarm':
      drawing = filled
        ? <><Path d="M5.2 5.8 8 8m10.8-2.2L16 8" {...common} strokeWidth={2.6} /><Circle cx="12" cy="13" r="7.2" fill={color} /><Path d="M12 9v4l2.5 1.5M8 20l-1.3 1.5m9.3-1.5 1.3 1.5" {...common} stroke="#FFFFFF" strokeWidth={2.1} /></>
        : <><Path d="M5.2 5.8 8 8m10.8-2.2L16 8" {...common} /><Circle cx="12" cy="13" r="7.2" {...common} /><Path d="M12 9v4l2.5 1.5M8 20l-1.3 1.5m9.3-1.5 1.3 1.5" {...common} /></>;
      break;
    case 'water':
      drawing = filled
        ? <><Path d="M12 3.2S6 10 6 14.7a6 6 0 0 0 12 0C18 10 12 3.2 12 3.2Z" fill={color} /><Path d="M9 15.5a3 3 0 0 0 3 3" {...common} stroke="#FFFFFF" strokeWidth={2.2} /></>
        : <><Path d="M12 3.2S6 10 6 14.7a6 6 0 0 0 12 0C18 10 12 3.2 12 3.2Z" {...common} /><Path d="M9 15.5a3 3 0 0 0 3 3" {...common} /></>;
      break;
    case 'sun':
      drawing = filled
        ? <><Circle cx="12" cy="12" r="5.1" fill={color} /><Path d="M12 2.5v2m0 15v2m9.5-9.5h-2m-15 0h-2m15.2-6.7-1.4 1.4m-10.6 10.6-1.4 1.4m13.4 0-1.4-1.4M6.7 6.7 5.3 5.3" {...common} strokeWidth={2.5} /></>
        : <><Circle cx="12" cy="12" r="4" {...common} /><Path d="M12 2.5v2m0 15v2m9.5-9.5h-2m-15 0h-2m15.2-6.7-1.4 1.4m-10.6 10.6-1.4 1.4m13.4 0-1.4-1.4M6.7 6.7 5.3 5.3" {...common} /></>;
      break;
    case 'medicine':
      drawing = filled
        ? <><Path d="M7.1 16.9a4.2 4.2 0 0 1 0-5.9l5.9-5.9a4.2 4.2 0 0 1 5.9 5.9L13 16.9a4.2 4.2 0 0 1-5.9 0Z" fill={color} /><Path d="m9 9 6 6" {...common} stroke="#FFFFFF" strokeWidth={2.2} /></>
        : <><Path d="M7.1 16.9a4.2 4.2 0 0 1 0-5.9l5.9-5.9a4.2 4.2 0 0 1 5.9 5.9L13 16.9a4.2 4.2 0 0 1-5.9 0Z" {...common} /><Path d="m9 9 6 6" {...common} /></>;
      break;
    case 'run':
      drawing = filled
        ? <><Circle cx="15.5" cy="4.8" r="2.2" fill={color} /><Path d="m12.8 8-3.1 3.5 3.2 2.3-2.2 5m2.1-10.8 3.7 2.8 3.3-.6M10 11.5l-3.5.8-2 3.3m7.7-1.8 3.4 3.2 3.6.1" {...common} strokeWidth={3.1} /><Path d="m9 19-1 2m9-4 2 1" {...common} strokeWidth={2.6} /></>
        : <><Circle cx="15.5" cy="4.8" r="2" {...common} /><Path d="m12.8 8-3.1 3.5 3.2 2.3-2.2 5m2.1-10.8 3.7 2.8 3.3-.6M10 11.5l-3.5.8-2 3.3m7.7-1.8 3.4 3.2 3.6.1" {...common} /></>;
      break;
    case 'book':
      drawing = filled
        ? <><Path d="M12 6.5c-2.3-1.7-5.2-1.9-8.5-.6v13c3.1-1.2 6.1-1 8.5.6m0-13c2.3-1.7 5.2-1.9 8.5-.6v13c-3.1-1.2-6.1-1-8.5.6Z" fill={color} /><Path d="M12 6.5v13m-5.5-10c1.3-.3 2.4-.2 3.5.3m7.5-.3c-1.3-.3-2.4-.2-3.5.3" {...common} stroke="#FFFFFF" strokeWidth={1.7} /></>
        : <><Path d="M12 6.5c-2.3-1.7-5.2-1.9-8.5-.6v13c3.1-1.2 6.1-1 8.5.6m0-13c2.3-1.7 5.2-1.9 8.5-.6v13c-3.1-1.2-6.1-1-8.5.6m0-13v13.6" {...common} /><Path d="M6.5 9.5c1.3-.3 2.4-.2 3.5.3m7.5-.3c-1.3-.3-2.4-.2-3.5.3" {...common} /></>;
      break;
    case 'coffee':
      drawing = filled
        ? <><Path d="M5 9h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Zm12 2h2a2 2 0 0 1 0 4h-2" fill={color} /><Path d="M8 5c-1-1 1-2 0-3m5 3c-1-1 1-2 0-3M4 23h13" {...common} strokeWidth={2.2} /><Path d="M8 12h5" {...common} stroke="#FFFFFF" strokeWidth={1.8} /></>
        : <><Path d="M5 9h12v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V9Zm12 2h2a2 2 0 0 1 0 4h-2M8 5c-1-1 1-2 0-3m5 3c-1-1 1-2 0-3M4 23h13" {...common} /></>;
      break;
    case 'apple':
      drawing = filled
        ? <><Path d="M12 8c-2.1-2-6.5-1.1-6.5 4 0 4.1 2.8 7.5 5.2 7.5 1 0 1.2-.7 2.6-.7s1.6.7 2.6.7c2.4 0 5.2-3.4 5.2-7.5 0-5.1-4.4-6-6.5-4-1 .9-1.6.9-2.6 0Z" fill={color} /><Path d="M12.5 7.3C12.2 4.8 14 3 17 3c0 2.5-1.7 4.2-4.5 4.3m-1 5.2c-1-1-2.4-1.2-3.5-.5" {...common} stroke="#FFFFFF" strokeWidth={1.8} /></>
        : <><Path d="M12 8c-2.1-2-6.5-1.1-6.5 4 0 4.1 2.8 7.5 5.2 7.5 1 0 1.2-.7 2.6-.7s1.6.7 2.6.7c2.4 0 5.2-3.4 5.2-7.5 0-5.1-4.4-6-6.5-4-1 .9-1.6.9-2.6 0Z" {...common} /><Path d="M12.5 7.3C12.2 4.8 14 3 17 3c0 2.5-1.7 4.2-4.5 4.3m-.5.2c-.2-1.4-.9-2.4-2.1-3.1" {...common} /></>;
      break;
    case 'moon':
      drawing = filled ? <><Path d="M19.8 15.1A8.3 8.3 0 0 1 8.9 4.2 8.5 8.5 0 1 0 19.8 15Z" fill={color} /><Circle cx="16.5" cy="6" r="1" fill="#FFFFFF" /><Circle cx="19.5" cy="9" r=".7" fill="#FFFFFF" /></> : <Path d="M19.8 15.1A8.3 8.3 0 0 1 8.9 4.2 8.5 8.5 0 1 0 19.8 15Z" {...common} />;
      break;
    case 'briefcase':
      drawing = filled
        ? <><Rect x="3" y="7" width="18" height="13" rx="2" fill={color} /><Path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-13 5h18m-11 0v2h4v-2" {...common} stroke="#FFFFFF" strokeWidth={1.8} /></>
        : <><Rect x="3" y="7" width="18" height="13" rx="2" {...common} /><Path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m-13 5h18m-11 0v2h4v-2" {...common} /></>;
      break;
    case 'target':
      drawing = filled
        ? <><Circle cx="12" cy="12" r="9" fill={color} /><Circle cx="12" cy="12" r="5.7" fill="#FFFFFF" /><Circle cx="12" cy="12" r="3" fill={color} /><Circle cx="12" cy="12" r="1.2" fill="#FFFFFF" /></>
        : <><Circle cx="12" cy="12" r="9" {...common} /><Circle cx="12" cy="12" r="5.5" {...common} /><Circle cx="12" cy="12" r="2" {...common} /></>;
      break;
    case 'music':
      drawing = filled
        ? <><Path d="M9 18V5l12-2v13" {...common} strokeWidth={3.2} /><Ellipse cx="6" cy="18" rx="3" ry="2.5" fill={color} /><Ellipse cx="18" cy="16" rx="3" ry="2.5" fill={color} /></>
        : <><Path d="M9 18V5l12-2v13" {...common} /><Ellipse cx="6" cy="18" rx="3" ry="2" {...common} /><Ellipse cx="18" cy="16" rx="3" ry="2" {...common} /></>;
      break;
    case 'home':
      drawing = filled
        ? <><Path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2v-9Z" fill={color} /><Path d="M10 21v-7h4v7" {...common} stroke="#FFFFFF" strokeWidth={1.8} /></>
        : <><Path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2v-9Z" {...common} /></>;
      break;
    case 'clock':
      drawing = filled
        ? <><Circle cx="12" cy="12" r="9" fill={color} /><Path d="M12 7v5l3.5 2" {...common} stroke="#FFFFFF" strokeWidth={2.2} /></>
        : <><Circle cx="12" cy="12" r="9" {...common} /><Path d="M12 7v5l3.5 2" {...common} /></>;
      break;
    case 'users':
      drawing = filled
        ? <><Circle cx="9" cy="8" r="3" fill={color} /><Path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1Z" fill={color} /><Circle cx="17" cy="8" r="2.5" fill={color} /><Path d="M17 14a4.5 4.5 0 0 1 3.5 4v2h-3" {...common} stroke={color} strokeWidth={2.7} /></>
        : <><Circle cx="9" cy="8" r="3" {...common} /><Path d="M3.5 20v-1a5.5 5.5 0 0 1 11 0v1m.5-15a3 3 0 0 1 0 5.8M18 14a4.5 4.5 0 0 1 2.5 4v2h-3" {...common} /></>;
      break;
    case 'user':
      drawing = filled
        ? <><Circle cx="12" cy="8" r="4" fill={color} /><Path d="M4 21a8 8 0 0 1 16 0Z" fill={color} /><Path d="M8.5 20.5a3.6 3.6 0 0 1 7 0" {...common} stroke="#FFFFFF" strokeWidth={1.8} /></>
        : <><Circle cx="12" cy="8" r="4" {...common} /><Path d="M4 21a8 8 0 0 1 16 0" {...common} /></>;
      break;
    case 'shield':
      drawing = filled
        ? <><Path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" fill={color} /><Path d="m9 12 2 2 4-4" {...common} stroke="#FFFFFF" strokeWidth={2.2} /></>
        : <><Path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" {...common} /><Path d="m9 12 2 2 4-4" {...common} /></>;
      break;
    case 'settings':
      drawing = <><Path d="m10.2 3.8.4-1.3h2.8l.4 1.3a8.6 8.6 0 0 1 1.8.8l1.3-.6 2 2-.6 1.3c.4.6.7 1.2.8 1.8l1.3.4v2.8l-1.3.4a8.6 8.6 0 0 1-.8 1.8l.6 1.3-2 2-1.3-.6a8.6 8.6 0 0 1-1.8.8l-.4 1.3h-2.8l-.4-1.3a8.6 8.6 0 0 1-1.8-.8l-1.3.6-2-2 .6-1.3a8.6 8.6 0 0 1-.8-1.8l-1.3-.4v-2.8l1.3-.4a8.6 8.6 0 0 1 .8-1.8l-.6-1.3 2-2 1.3.6a8.6 8.6 0 0 1 1.8-.8Z" {...common} /><Circle cx="12" cy="12" r="3" {...common} /></>;
      break;
    case 'logout':
      drawing = <><Path d="M14 8l4 4-4 4m4-4H8" {...common} /><Path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6" {...common} /></>;
      break;
    case 'chevron':
      drawing = <Path d="m9 18 6-6-6-6" {...common} />;
      break;
    case 'close':
      drawing = <Path d="m18 6-12 12M6 6l12 12" {...common} />;
      break;
    case 'plus':
      drawing = <Path d="M12 5v14m-7-7h14" {...common} />;
      break;
    case 'sparkle':
      drawing = <><Path d="m12 3 2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" {...common} /><Path d="m19 2 .8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8L19 2Z" {...common} /></>;
      break;
    case 'calendar':
      drawing = <><Rect x="3.5" y="5" width="17" height="16" rx="2.5" {...common} /><Path d="M16 3v4M8 3v4M3.5 10h17" {...common} /><Path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" {...common} strokeWidth={2.6} /></>;
      break;
    case 'bell':
      drawing = <><Path d="M18 9a6 6 0 0 0-12 0c0 6.5-2.5 7.5-2.5 9h17C20.5 16.5 18 15.5 18 9ZM10 21h4" {...common} /><Path d="M12 2v1" {...common} /></>;
      break;
    case 'share':
      drawing = <><Circle cx="18" cy="5" r="3" {...common} /><Circle cx="6" cy="12" r="3" {...common} /><Circle cx="18" cy="19" r="3" {...common} /><Path d="m8.7 10.6 6.6-4.2m-6.6 7 6.6 4" {...common} /></>;
      break;
    case 'link':
      drawing = <Path d="M10 13a5 5 0 0 0 7.1 0l3-3A5 5 0 0 0 13 2.9l-1.7 1.7m2.7 6.4a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7" {...common} />;
      break;
    case 'check':
      drawing = <Path d="m5 12 4 4L19 6" {...common} />;
      break;
    case 'community':
      drawing = filled
        ? <><Circle cx="12" cy="6" r="3" fill={color} /><Circle cx="5" cy="10" r="2.2" fill={color} /><Circle cx="19" cy="10" r="2.2" fill={color} /><Path d="M6 21v-1.5a6 6 0 0 1 12 0V21Zm-3.5-2v-1a4 4 0 0 1 3-3.8m16 4.8v-1a4 4 0 0 0-3-3.8" {...common} strokeWidth={2.7} /></>
        : <><Circle cx="12" cy="6" r="3" {...common} /><Circle cx="5" cy="10" r="2.2" {...common} /><Circle cx="19" cy="10" r="2.2" {...common} /><Path d="M6 21v-1.5a6 6 0 0 1 12 0V21M2.5 19v-1a4 4 0 0 1 3-3.8m16 4.8v-1a4 4 0 0 0-3-3.8" {...common} /></>;
      break;
    case 'info':
      drawing = <><Circle cx="12" cy="12" r="9" {...common} /><Path d="M12 11v5m0-8h.01" {...common} /></>;
      break;
  }

  return <Svg width={size} height={size} viewBox="0 0 24 24">{drawing}</Svg>;
}
