import {forwardRef} from 'react';
import type {LucideIcon,LucideProps} from 'lucide-react';
import type {FeatureId} from './planningNavigation';

// Original solid glyph family: a shared 24-unit grid, open cutouts, rounded shapes.
function glyph(path:string):LucideIcon {
 return forwardRef<SVGSVGElement,LucideProps>(({size=24,color='currentColor',strokeWidth:_strokeWidth,absoluteStrokeWidth:_absoluteStrokeWidth,...props},ref)=><svg ref={ref} width={size} height={size} viewBox="0 0 24 24" fill={color} aria-hidden="true" {...props}><path fillRule="evenodd" d={path}/></svg>);
}
const Day=glyph('M12 2.8 2.8 10a1.5 1.5 0 0 0 .9 2.7h1.2v6.2c0 1.3 1 2.3 2.3 2.3h3.1v-5.3h3.4v5.3h3.1c1.3 0 2.3-1 2.3-2.3v-6.2h1.2a1.5 1.5 0 0 0 .9-2.7L12 2.8Z');
const Tasks=glyph('M6 3.2h12a3.5 3.5 0 0 1 3.5 3.5v10.6a3.5 3.5 0 0 1-3.5 3.5H6a3.5 3.5 0 0 1-3.5-3.5V6.7A3.5 3.5 0 0 1 6 3.2Zm10.9 5.2a1 1 0 0 0-1.4 0l-4.9 5-2.1-2.1a1 1 0 0 0-1.4 1.4l2.8 2.8a1 1 0 0 0 1.4 0l5.6-5.7a1 1 0 0 0 0-1.4Z');
const Folder=glyph('M3 6a2.5 2.5 0 0 1 2.5-2.5H10l2.5 2.8h6A2.5 2.5 0 0 1 21 8.8v9.3a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.1V6Zm5.1 4.7a1 1 0 0 0 0 2h7.8a1 1 0 0 0 0-2H8.1Zm0 4a1 1 0 0 0 0 2h4a1 1 0 0 0 0-2h-4Z');
const Calendar=glyph('M7 2a1 1 0 0 1 1 1v2h8V3a1 1 0 0 1 2 0v2h.5A3 3 0 0 1 21.5 8v10.5a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3H6V3a1 1 0 0 1 1-1ZM5 9.5h14v1.8H5V9.5Zm2 4.2h2.3V16H7v-2.3Zm4 0h2.3V16H11v-2.3Zm4 0h2.3V16H15v-2.3ZM7 17.4h2.3v2H7v-2Z');
const Focus=glyph('M12 2.5a9.5 9.5 0 1 0 9.5 9.5A9.5 9.5 0 0 0 12 2.5Zm0 2a7.5 7.5 0 1 1-7.5 7.5A7.5 7.5 0 0 1 12 4.5ZM12 7a1 1 0 0 1 1 1v3.4l2.5 1.6a1 1 0 1 1-1 1.7L11 12.5V8a1 1 0 0 1 1-1Z');
const Sprout=glyph('M11 21v-7C5.4 14 2.5 10 3.2 4c5.5-.2 8.8 2.4 9 6.8 1.4-3.2 4.4-4.7 8.8-4.6-.2 6.2-3.6 9.2-8 9.2V21h-2Z');
const Notes=glyph('M6 2.8h9.5L21 8.3v11a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V5.8a3 3 0 0 1 3-3ZM15 5v4h4l-4-4ZM7 11h10v1.8H7V11Zm0 4h7v1.8H7V15Z');
const Chart=glyph('M3 19.5h18v2H3v-2ZM4 18v-6h4v6H4Zm6 0V7h4v11h-4Zm6 0V3h4v15h-4Z');
const Compass=glyph('M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19ZM17 7l-3.1 6.9L7 17l3.1-6.9L17 7Zm-5.4 4.6a.8.8 0 1 0 1 1.2.8.8 0 0 0-1-1.2Z');
const Settings=glyph('M10 2.5h4l.7 2.6 2.1 1.2 2.6-.7 2 3.5-1.9 1.9v2l1.9 1.9-2 3.5-2.6-.7-2.1 1.2-.7 2.6h-4l-.7-2.6-2.1-1.2-2.6.7-2-3.5L4.5 13v-2L2.6 9.1l2-3.5 2.6.7 2.1-1.2.7-2.6Zm2 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z');
export const FEATURE_ICONS: Record<FeatureId, LucideIcon> = {
 dashboard:Day,workspace:Tasks,projects:Folder,calendar:Calendar,pomodoro:Focus,habits:Sprout,useful_info:Notes,events:Calendar,tracking:Chart,capacity:Compass,planner:Compass,analytics:Chart,sync:Settings,
};
