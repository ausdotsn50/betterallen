import { Outlet, useLocation, Navigate } from 'react-router-dom';
import Section from '../../components/ui/Section';
import ElectedOfficialsNav from '../../components/gov-components/ElectedOfficialsNav';
import PageBanner from '@/components/ui/PageBanner';
import GovernmentNav from '@/components/gov-components/GovernmentNav';
import { governmentCategories } from '@/data/yamlLoader';
import type { Category } from '@/data/yamlLoader';

const Government: React.FC = () => {
  const location = useLocation();
  const currentPath = location.pathname;
  const isElectedOfficialsRoute = currentPath.startsWith(
    '/government/elected-officials'
  );

  // FIX: Safety Redirect. If user hits exactly /government, bounce them to elected-officials
  if (currentPath === '/government' || currentPath === '/government/') {
    return <Navigate to="/government/elected-officials" replace />;
  }

  // Extract route key from path (e.g., /government/elected-officials/committees → elected-officials)
  // Sub-routes inherit the parent category's banner
  const pathAfterGovernment =
    currentPath.split('/government/')[1] || 'elected-officials';
  const topLevelSlug = pathAfterGovernment.split('/')[0];
  const categoryData = (governmentCategories.categories as Category[]).find(
    c => c.slug === topLevelSlug
  );

  return (
    <>
      {/* Let child page handles its own SEO */}
      {categoryData && (
        <PageBanner
          title={categoryData.category}
          description={categoryData.description}
        />
      )}

      <Section aria-label="Government information sections">
        <GovernmentNav />

        {isElectedOfficialsRoute && (
          <nav className="mt-6" aria-label="Elected officials navigation">
            <ElectedOfficialsNav />
          </nav>
        )}

        {/* Nested content area for subroutes */}
        <div className="mt-6">
          <Outlet />
        </div>
      </Section>
    </>
  );
};

export default Government;
