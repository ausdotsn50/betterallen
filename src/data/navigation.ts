import type { NavigationItem } from '../types';
import { serviceCategories as servicesData } from './yamlLoader';
import popularServices from './popularService.json';
import { governmentCategories as governmentData } from './yamlLoader';

interface Subcategory {
  name: string;
  slug: string;
}

interface Category {
  category: string;
  slug: string;
  subcategories: Subcategory[];
}

interface PopularCategory {
  labelKey: string;
  label: string;
  slug: string;
  icon: string;
  color: string;
}

export const mainNavigation: NavigationItem[] = [
  {
    label: 'Home',
    href: '/',
  },
  {
    label: 'Services',
    href: '/services',
    children: (servicesData.categories as Category[]).map(category => ({
      label: category.category,
      href: `/services/${category.slug}`,
    })),
  },
  {
    label: 'Government',
    href: '/government',
    children: (governmentData.categories as Category[]).map(category => ({
      label: category.category,
      href: `/government/${category.slug}`,
    })),
  },
  {
    label: 'Transparency',
    href: '/transparency',
  },
  {
    label: 'Tourism',
    href: '/tourism',
  },
  {
    label: 'Contact',
    href: '/contact',
  },
  {
    label: 'About',
    href: '/about',
    children: [
      { label: 'Allen', href: '/about/allen' },
      { label: 'BetterGov', href: '/about/bettergov' },
    ],
  },
];

export const footerNavigation = {
  mainSections: [
    {
      title: 'About',
      links: [
        { label: 'About the Portal', href: '/about' },
        // { label: 'Privacy Policy', href: '/privacy' },
        // { label: 'Terms of Use', href: '/terms' },
        { label: 'Contact Us', href: '/contact' },
        { label: 'Community Discord', href: 'https://discord.gg/mHtThpN8bT' },
      ],
    },
    {
      title: 'Services',
      links: [
        { label: 'All Services', href: '/services' },
        ...(popularServices.popularCategories as PopularCategory[])
          .slice(0, 6)
          .map(category => ({
            label: category.labelKey,
            href: `/services/${category.slug}`,
          })),
        { label: 'Hotlines', href: '/philippines/hotlines' },
        { label: 'Holidays', href: '/philippines/holidays' },
      ],
    },
    {
      title: 'Government',
      links: [
        { label: 'Open Data', href: 'https://data.gov.ph' },
        { label: 'Freedom of Information', href: 'https://www.foi.gov.ph' },
        {
          label: 'Contact Center',
          href: 'https://contactcenterngbayan.gov.ph',
        },
        {
          label: 'Official Gazette',
          href: 'https://www.officialgazette.gov.ph',
        },
      ],
    },
  ],
  socialLinks: [
    { label: 'Facebook', href: 'https://facebook.com/govph' },
    { label: 'Twitter', href: 'https://twitter.com/govph' },
    { label: 'Instagram', href: 'https://instagram.com/govph' },
    { label: 'YouTube', href: 'https://youtube.com/govph' },
  ],
};
