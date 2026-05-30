// Standalone route: /admin/quick-guide
// Renders the QuickGuide component inside the normal AdminLayout page area.
import QuickGuide from '../../components/QuickGuide.jsx';

export default function QuickGuidePage() {
  return <QuickGuide modal={false} />;
}
