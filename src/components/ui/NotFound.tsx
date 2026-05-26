import Section from './Section';
import Breadcrumbs, { BreadcrumbItem } from './Breadcrumbs';
import { Banner } from '@bettergov/kapwa/banner';

const NotFound = ({
  title,
  description,
  items,
}: {
  title: string;
  description: string;
  items: BreadcrumbItem[];
}) => {
  return (
    <Section className="p-3 mb-12">
      <Breadcrumbs items={items} className="mb-8" />
      <Banner type="error" title={title} description={description} icon />
    </Section>
  );
};

export default NotFound;
